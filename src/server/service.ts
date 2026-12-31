import { GENERATIONS, type Generation } from '@/content/types'
import { SECRETS } from '@/content/secrets'
import { ANIMALS, HATS, TINTS, type Look } from '@/ui/critter/looks'
import { makeRng } from '@/engine/rng'
import {
  active, advance, allAnswered, createRoom, ctx, host, lateTeam, mayAdvance, midnightDue, midnightStart, moduleOf, phoneView, tvView, type Change, type Env, type HostCmd, type TvView, type PhoneView,
} from '@/engine/show'
import { fillers } from '@/engine/info'
import { pause, resume } from '@/engine/phase'
import { plus } from '@/engine/points'
import { recompute } from '@/engine/score'
import type { Player, PlayerId, Sub } from '@/engine/types'
import { partyMidnight } from '@/engine/midnight'
import { makePass, newCode, newId, newPin, readPass, ticketId, topicFor } from './auth'
import { withPhoto } from '@/engine/finale'
import { keepsakeOf, keepToken, readKeepToken, WISH_MAX, wishId } from './keepsake'
import { cleanName, cleanText, isRude } from './text'
import { HOST_LINK, opensHost } from './hostlink'
import type { Live, LiveInfo, LiveMessage } from './live'
import type { Loaded, Store } from './store'

export class Oops extends Error { constructor(message: string, public status = 400) { super(message) } }
export type View = TvView | PhoneView
export interface Reply { now: number; v?: number; view?: View; live?: Record<string, unknown> | null; [k: string]: unknown }

const TV_LOST_MS = 9_000
/** A show whose TV page was closed (the laptop opened a newer one) must not be started from a phone that is still in it. */
const TV_GONE_MS = 25_000
/** The host's link looks for a show whose TV page said something this recently. */
const TV_ON_MS = 30_000

export class Service {
  constructor(private store: Store, private live: Live, private secret: string, private build = 'dev', private hostLink = HOST_LINK) {}

  // ---------- small helpers ----------
  private env = (l: Loaded): Env => ({ now: l.now, state: l.state, players: l.players, subs: l.subs, sums: l.sums })
  private topic = (code: string, who: string) => topicFor(this.secret, code, who)
  private async need(code: string) {
    const l = await this.store.load(code)
    if (!l) throw new Oops('That show has ended. Ask for the new code.', 404)
    return l
  }
  private who(pass: unknown) {
    const w = readPass(this.secret, pass)
    if (!w) throw new Oops('Please join again.', 401)
    return w
  }
  private viewFor(l: Loaded, who: string): View {
    if (who === 'tv') return tvView(this.env(l))
    const me = l.players.find(p => p.id === who)
    if (!me || me.removed) throw new Oops('You were taken off the list. Join again to come back.', 410)
    return phoneView(this.env(l), me)
  }
  private liveFor(l: Loaded, who: string) {
    const m = moduleOf(l.state)
    const e = this.env(l)
    const me = l.players.find(p => p.id === who)
    const extra = m?.live && (who === 'tv' || me) ? m.live(ctx(e), l.state.game, who === 'tv' ? 'tv' : me!) : null
    if (who !== 'tv') return extra
    const a = [...new Set(l.subs.filter(s => s.key === 'a').map(s => s.player))]
    return { answered: a, ...extra }
  }

  /** Send every phone and the TV their own private picture of the new screen, in one go. */
  private async pushAll(l: Loaded) {
    const msgs: LiveMessage[] = [{ topic: this.topic(l.state.code, 'tv'), event: 'view', payload: { v: l.v, now: l.now, view: this.viewFor(l, 'tv') } }]
    for (const p of active(l.players)) if (!p.bot) msgs.push({ topic: this.topic(l.state.code, p.id), event: 'view', payload: { v: l.v, now: l.now, view: this.viewFor(l, p.id) } })
    await this.live.publish(msgs)
  }

  private async save(l: Loaded, c: Change): Promise<Loaded | null> {
    if (!(await this.store.commit(l.state.code, l.v, c))) return null
    const moved = c.state.phase.id !== l.state.phase.id
    const next: Loaded = { ...l, state: c.state, v: l.v + 1, subs: moved ? [] : l.subs, sums: plus(l.sums, c.awards ?? []), players: c.teams ? l.players.map(p => (p.id in c.teams! ? { ...p, team: c.teams![p.id]! } : p)) : l.players }
    await this.pushAll(next)
    return next
  }

  /** Close the current screen, read every answer, then save the points and the next screen together. */
  private async moveOn(code: string, phaseId: string, how: (e: Env) => Change | { error: string }): Promise<Loaded | null> {
    for (let i = 0; i < 4; i++) {
      const l = await this.store.close(code, phaseId)
      if (!l) return null
      const c = how(this.env(l))
      if ('error' in c) throw new Oops(c.error, 409)
      const next = await this.save(l, c)
      if (next) return next
    }
    return null
  }

  // ---------- opening a show ----------
  async create(b: { rehearsal?: boolean; midnightAt?: number; finishBy?: number; bots?: number }) {
    const now = await this.store.now()
    const midnightAt = typeof b.midnightAt === 'number' && b.midnightAt > now - 3600_000 && b.midnightAt < now + 7 * 86400_000 ? b.midnightAt : partyMidnight(now)
    for (let i = 0; i < 20; i++) {
      const state = createRoom({ code: newCode(), seed: parseInt(newId(5).replace(/\D/g, '') || '7', 10) + i + (now % 1e6), now, pin: newPin(), hostKey: newId(12), midnightAt, finishBy: b.finishBy ?? midnightAt - 15 * 60_000, rehearsal: !!b.rehearsal })
      if (!(await this.store.create(state))) continue
      if (b.bots) await this.addBots(state.code, Math.min(59, b.bots))
      return { ...(await this.hello(makePass(this.secret, state.code, 'tv'))), pass: makePass(this.secret, state.code, 'tv') }
    }
    throw new Oops('Could not open a new show. Try again.', 503)
  }

  async addBots(code: string, n: number) {
    const NAMES = ['Grandma Salma', 'Grandpa Fouad', 'Rima', 'Ziad G', 'Nour', 'Karma', 'Jad', 'Tala', 'Sami', 'Yara', 'Omar', 'Lynn', 'Rami', 'Dana', 'Fares', 'Maya', 'Walid', 'Hala', 'Ziad', 'Rasha', 'Bassem', 'Joumana', 'Tarek', 'Lina', 'Kinan', 'Aya', 'Nabil', 'Sirine', 'Hadi', 'Rola', 'Majd', 'Zeina', 'Adam', 'Leen', 'Samir', 'Ghada', 'Tony', 'Mira', 'Anas', 'Layal', 'Khaled', 'Nadine', 'Bilal', 'Sahar', 'Ramzi', 'Dima', 'Wael', 'Joelle', 'Faris', 'Rana', 'Elie', 'Salma', 'Mazen', 'Hiba', 'Issam', 'Reem', 'Nadim', 'Carla', 'Tamer', 'Lara']
    const l = await this.need(code)
    const rng = makeRng(l.state.seed, 'bots', l.players.length)
    for (let i = 0; i < n; i++) {
      const k = l.players.length + i
      const name = NAMES[k % NAMES.length]! + (k >= NAMES.length ? ` ${k}` : '')
      await this.store.addPlayer(code, {
        id: newId(), name, look: { animal: ANIMALS[k % 16]!, hat: HATS[(k * 3 + (k >> 4)) % 8]!, tint: TINTS[(k * 5 + (k >> 3)) % 8]! }, photo: null,
        gen: name.startsWith('Grand') ? 'legends' : GENERATIONS[[2, 1, 2, 1, 0, 2, 3, 1][k % 8]!]!, team: l.state.teams.length ? k % l.state.teams.length : null,
        secrets: rng.shuffle(SECRETS).slice(0, 3).map(q => ({ q: q.id, a: q.example })), host: false, bot: true, removed: false, joinedAt: l.now, seenAt: l.now, hidden: false,
      })
    }
    await this.refresh(code)
  }

  /** Joins and profile changes don't touch the show's version; the TV and the hosts' phones are simply told who is here now. */
  private async refresh(code: string) {
    const l = await this.need(code)
    await this.live.publish([
      { topic: this.topic(code, 'tv'), event: 'live', payload: { phaseId: l.state.phase.id, people: tvView(this.env(l)).people, hostJoined: l.players.some(p => p.host && !p.removed) } },
      ...active(l.players).filter(p => p.host).map(p => ({ topic: this.topic(code, p.id), event: 'view' as const, payload: { v: l.v, now: l.now, view: this.viewFor(l, p.id) } })),
    ])
    return l
  }

  async peek(code: unknown) {
    const l = typeof code === 'string' ? await this.store.load(code.toUpperCase()) : null
    if (!l) throw new Oops("That code isn't right. Look at the TV and try again.", 404)
    const ps = active(l.players)
    // people whose phone has gone quiet can be picked back up from another phone
    return { code: l.state.code, started: l.state.phase.kind !== 'lobby', count: ps.length, lost: ps.filter(p => !p.bot && l.now - p.seenAt > 15_000).map(p => ({ id: p.id, name: p.name, look: p.look, photo: p.photo })) }
  }

  /**
   * `ticket` is a random word the phone makes up once per form. If the answer to a join got lost on the way back,
   * the phone asks again with the same ticket and gets the same seat instead of "that name is taken".
   */
  async join(b: { code: string; name: string; look?: Look; gen: Generation; hostKey?: string; ticket?: string }) {
    const l = await this.need(String(b.code).toUpperCase())
    const name = cleanName(b.name)
    if (!name) throw new Oops('Type your name first.')
    if (isRude(name) && !/^nik$/i.test(name)) throw new Oops("Please choose a family-friendly name.")
    if (!GENERATIONS.includes(b.gen)) throw new Oops('Pick your generation.')
    const code = l.state.code
    const id = typeof b.ticket === 'string' && b.ticket.length >= 12 ? ticketId(this.secret, code, b.ticket.slice(0, 64)) : newId()
    const seat = async () => { const pass = makePass(this.secret, code, id); return { ...(await this.hello(pass)), pass } }
    if (l.players.some(p => p.id === id && !p.removed)) return seat()
    if (active(l.players).length >= 80) throw new Oops('The show is full.')
    const isHost = !!b.hostKey && b.hostKey === l.state.hostKey
    const k = l.players.length
    const okLook = b.look && ANIMALS.includes(b.look.animal) && HATS.includes(b.look.hat) && TINTS.includes(b.look.tint)
    const p: Player = {
      id, name, look: okLook ? b.look! : { animal: ANIMALS[(k * 7) % 16]!, hat: HATS[(k * 3) % 8]!, tint: TINTS[(k * 5) % 8]! }, photo: null, gen: b.gen,
      team: l.state.teams.length ? lateTeam(this.env(l)) : null, secrets: [], host: isHost, bot: false, removed: false, joinedAt: l.now, seenAt: l.now, hidden: false,
    }
    if ((await this.store.addPlayer(code, p)) === 'name') {
      // two copies of the same request side by side: the other one won, and this phone is in
      if ((await this.need(code)).players.some(q => q.id === id && !q.removed)) return seat()
      throw new Oops(`Someone is already "${name}". Try "${name} 2" or add a last initial.`, 409)
    }
    const n = await this.refresh(code)
    // Start was pressed at the very same moment: this guest still needs a team
    if (n.state.teams.length && n.players.find(q => q.id === id)?.team === null) { await this.store.patchPlayer(code, id, { team: lateTeam(this.env(n)) }); await this.refresh(code) }
    return seat()
  }

  /** "Is this you?": take a quiet player back on a new phone. */
  async reclaim(b: { code: string; id: string; hostKey?: string }) {
    const l = await this.need(String(b.code).toUpperCase())
    const p = l.players.find(q => q.id === b.id && !q.removed && !q.bot)
    if (!p) throw new Oops('That player has left.', 404)
    if (l.now - p.seenAt < 15_000) throw new Oops(`${p.name} is playing on another phone right now.`, 409)
    if (b.hostKey && b.hostKey === l.state.hostKey && !p.host) { await this.store.patchPlayer(l.state.code, p.id, { host: true }); await this.refresh(l.state.code) }
    const pass = makePass(this.secret, l.state.code, p.id)
    return { ...(await this.hello(pass)), pass }
  }

  // ---------- staying in step ----------
  async hello(pass: unknown): Promise<Reply & { liveInfo: LiveInfo; id: string; code: string }> {
    const { code, who } = this.who(pass)
    await this.store.seen(code, who, false)
    const l = await this.wake(await this.need(code), who)
    return { now: l.now, v: l.v, view: this.viewFor(l, who), live: this.liveFor(l, who), liveInfo: this.live.info(this.topic(code, who)), id: who, code, build: this.build }
  }

  /** The TV coming back restarts a show that was waiting for it. */
  private async wake(l: Loaded, who: string): Promise<Loaded> {
    // opened days before and still in the lobby: tonight has its own midnight
    if (who === 'tv' && l.state.phase.kind === 'lobby' && l.now > l.state.midnightAt + 6 * 3600_000) { const midnightAt = partyMidnight(l.now); return (await this.save(l, { state: { ...l.state, midnightAt, finishBy: midnightAt - 15 * 60_000, midnight: null, midnightDone: false, phase: { ...l.state.phase, pausedAt: null, pauseWhy: null, resumeAt: null } }, awards: [] })) ?? l }
    if (who === 'tv' && midnightDue(l.state, l.now)) return (await this.save(l, { state: midnightStart(l.state, l.now), awards: [] })) ?? l
    if (who === 'tv' && l.state.phase.pauseWhy === 'tv' && !l.state.midnight) return (await this.save(l, { state: { ...l.state, phase: resume(l.state.phase, l.now) }, awards: [] })) ?? l
    return l
  }

  async check(b: { pass: string; v: number; hidden?: boolean; touch?: boolean; full?: boolean }): Promise<Reply> {
    const { code, who } = this.who(b.pass)
    const s = await this.store.seen(code, who, !!b.hidden)
    if (!s) throw new Oops('That show has ended.', 404)
    if (b.touch && who !== 'tv') for (let i = 0; i < 3; i++) {
      const l = await this.need(code)
      if ((l.state.missed[who] ?? 0) < 2 || await this.save(l, { state: { ...l.state, missed: { ...l.state.missed, [who]: 0 } }, awards: [] })) break
    } else if (who !== 'tv' && s.v === b.v && !b.full) return { now: s.now, v: s.v, build: this.build }
    let l = await this.wake(await this.need(code), who)
    if (who === 'tv' && allAnswered(this.env(l))) l = (await this.moveOn(code, l.state.phase.id, advance)) ?? (await this.need(code))
    return { now: l.now, v: l.v, ...(l.v !== b.v || who === 'tv' || b.full ? { view: this.viewFor(l, who) } : {}), live: this.liveFor(l, who), build: this.build }
  }

  async advance(b: { pass: string; phaseId: string }): Promise<Reply> {
    const { code, who } = this.who(b.pass)
    const l = await this.need(code)
    if (l.state.phase.id === b.phaseId) {
      // nobody is at the TV: hold the show rather than play it to an empty screen
      if (who !== 'tv' && l.now - l.tvSeen > TV_LOST_MS) {
        if (l.state.phase.pausedAt === null) await this.save(l, { state: { ...l.state, phase: pause(l.state.phase, l.now, 'tv') }, awards: [] })
        return { now: l.now, held: true }
      }
      const may = mayAdvance(this.env(l))
      if (!may.ok) return { now: l.now, retryInMs: may.retryInMs }
      const done = await this.moveOn(code, b.phaseId, advance)
      if (done) return { now: done.now, v: done.v, view: this.viewFor(done, who) }
    }
    const cur = await this.need(code)
    return { now: cur.now, v: cur.v, view: this.viewFor(cur, who) }
  }

  // ---------- players do things ----------
  async send(b: { pass: string; phaseId: string; key: string; value: unknown; at?: number }): Promise<Reply> {
    const { code, who } = this.who(b.pass)
    return this.sendAs(code, who, b)
  }

  async sendAs(code: string, who: PlayerId, b: { phaseId: string; key: string; value: unknown; at?: number }): Promise<Reply> {
    if (typeof b.key !== 'string' || b.key.length > 40) throw new Oops('Bad key.')
    for (let tries = 0; tries < 5; tries++) {
      const l = await this.need(code)
      const e = this.env(l)
      const me = l.players.find(p => p.id === who && !p.removed)
      if (!me) throw new Oops('Please join again.', 410)
      const { phase } = l.state
      if (phase.id !== b.phaseId) return { now: l.now, v: l.v, result: 'moved', view: this.viewFor(l, who) }
      if (phase.pausedAt !== null) return { now: l.now, result: 'paused' }
      const m = moduleOf(l.state)
      if (b.key === 'draw') return this.draw(l, who, b.value, b.at)
      const r = m ? m.submit(ctx(e), l.state.game, me, b.key, b.value)
        : phase.kind === 'tutorial' && b.key === 'a' ? { store: { key: 'a', value: true, mode: 'first' as const } } : { error: 'closed' }
      if ('error' in r) return { now: l.now, result: r.error === 'closed' ? 'closed' : 'refused', message: r.error }
      if ('state' in r) {
        // buttons that change the game for everyone, such as the referee's
        let c: Change = { state: { ...l.state, game: r.state, phase: { ...phase, ...r.spec } }, awards: [] }
        if (r.next) c = advance({ ...e, state: c.state })
        const next = await this.save(l, c)
        if (!next) continue
        return { now: next.now, v: next.v, result: 'ok', view: this.viewFor(next, who) }
      }
      if (l.now < phase.opensAt - 250) return { now: l.now, result: 'early' }
      const at = Math.round(Math.min(l.now, Math.max(phase.opensAt, l.now - 5000, Number(b.at) || l.now), phase.endsAt ?? Infinity))
      const res = await this.store.submit(code, { phaseId: phase.id, player: who, ...r.store, at })
      if (res !== 'ok') return { now: l.now, result: res }
      // count only after it is saved, so the last two people can't each think the other is missing
      const after = await this.need(code)
      if (after.state.phase.id === phase.id) {
        if (allAnswered(this.env(after))) {
          const done = await this.moveOn(code, phase.id, advance)
          if (done) return { now: done.now, v: done.v, result: 'ok', saved: r.store.value, view: this.viewFor(done, who) }
        } else await this.ticks(after, me)
      }
      return { now: after.now, result: 'ok', saved: after.subs.find(s => s.player === who && s.key === r.store.key)?.value ?? r.store.value, live: this.liveFor(after, who) }
    }
    return { now: await this.store.now(), result: 'busy' }
  }

  /**
   * A drawing, saved every few seconds while it grows. The strokes go to the picture shelf, never into the answers,
   * because those are read again with every tap in the room. The game only gets how much was drawn (key "d").
   */
  private async draw(l: Loaded, who: PlayerId, value: unknown, at0?: number): Promise<Reply> {
    const { phase } = l.state, code = l.state.code
    const v = value as { body?: unknown; n?: unknown; ms?: unknown } | null
    const id = moduleOf(l.state)?.canvas?.(l.state.game, who)
    if (!id) return { now: l.now, result: 'closed' }
    if (typeof v?.body !== 'string' || v.body.length > 90_000 || !v.body.startsWith('{')) throw new Oops('That drawing is too big to save.')
    if (l.now < phase.opensAt - 250) return { now: l.now, result: 'early' }
    const at = Math.round(Math.min(l.now, Math.max(phase.opensAt, Number(at0) || l.now), phase.endsAt ?? Infinity))
    const meta = { n: Math.min(9999, Math.max(0, Math.floor(Number(v.n) || 0))), ms: Math.min(600_000, Math.max(0, Math.floor(Number(v.ms) || 0))) }
    // the note is written first: once it is refused the paper has been collected, and the picture must not change any more
    const res = await this.store.submit(code, { phaseId: phase.id, player: who, key: 'd', value: meta, mode: 'last', at })
    if (res !== 'ok') return { now: l.now, result: res }
    await this.store.putMedia(code, { id, kind: 'drawing', owner: who, body: v.body, meta }, at - phase.opensAt)
    return { now: l.now, result: 'ok', saved: true }
  }

  /** Tell the TV who has answered, and teammates what their team is up to. */
  private async ticks(l: Loaded, me: Player) {
    const code = l.state.code, phaseId = l.state.phase.id
    const msgs: LiveMessage[] = [{ topic: this.topic(code, 'tv'), event: 'live', payload: { phaseId, n: l.subs.length, ...this.liveFor(l, 'tv') } }]
    if (moduleOf(l.state)?.live && me.team !== null) for (const p of active(l.players)) if (p.team === me.team && !p.bot) {
      const x = this.liveFor(l, p.id)
      if (x) msgs.push({ topic: this.topic(code, p.id), event: 'live', payload: { phaseId, n: l.subs.length, ...x } })
    }
    await this.live.publish(msgs)
  }

  async react(b: { pass: string; emoji: number }) {
    const { code, who } = this.who(b.pass)
    const n = Math.floor(Number(b.emoji))
    if (n >= 0 && n < 8) await this.live.publish([{ topic: this.topic(code, 'tv'), event: 'react', payload: { e: n, id: who } }])
    return { now: Date.now() }
  }

  async profile(b: { pass: string; name?: string; look?: Look; /** null: be an animal after all */ photo?: null; gen?: Generation; secrets?: { q: string; a: string }[] }): Promise<Reply> {
    const { code, who } = this.who(b.pass)
    const patch: Parameters<Store['patchPlayer']>[2] = {}
    if (b.name !== undefined) { patch.name = cleanName(b.name); if (!patch.name || isRude(patch.name)) throw new Oops('Pick another name.') }
    if (b.look && ANIMALS.includes(b.look.animal) && HATS.includes(b.look.hat) && TINTS.includes(b.look.tint)) patch.look = { animal: b.look.animal, hat: b.look.hat, tint: b.look.tint }
    if (b.photo === null) patch.photo = null
    if (b.gen && GENERATIONS.includes(b.gen)) patch.gen = b.gen
    if (b.secrets) {
      patch.secrets = b.secrets.slice(0, 5).filter(s => SECRETS.some(q => q.id === s.q)).map(s => ({ q: s.q, a: cleanText(s.a, 60) })).filter(s => s.a)
      if (patch.secrets.some(s => isRude(s.a))) throw new Oops('Please keep it family-friendly.')
    }
    if ((await this.store.patchPlayer(code, who, patch)) === 'name') throw new Oops('Someone already has that name.', 409)
    const l = await this.refresh(code)
    return { now: l.now, v: l.v, view: this.viewFor(l, who) }
  }

  /** The secret questions in this person's own order, so a room of people answers different ones. At most one that isn't a joke. */
  async secrets(b: { pass: string }) {
    const { code, who } = this.who(b.pass)
    const l = await this.need(code)
    const mixed = makeRng(l.state.seed, 'secrets', who).shuffle(SECRETS)
    const warm = mixed.find(q => q.warm)
    return { now: l.now, questions: [...mixed.filter(q => !q.warm), ...(warm ? [warm] : [])].map(q => ({ id: q.id, ask: q.ask, example: q.example })) }
  }

  async photo(pass: unknown, small: string, large: string): Promise<Reply> {
    const { code, who } = this.who(pass)
    const ok = (s: string, max: number) => typeof s === 'string' && s.length < max && /^[A-Za-z0-9+/=]+$/.test(s) && (s.startsWith('/9j/') || s.startsWith('UklG'))
    if (!ok(small, 30_000) || !ok(large, 180_000)) throw new Oops('That picture did not work. Try another one.')
    const id = newId(12)
    await Promise.all([this.store.putMedia(code, { id: `${id}-s`, kind: 'selfie', owner: who, body: small, meta: {} }), this.store.putMedia(code, { id: `${id}-l`, kind: 'selfie', owner: who, body: large, meta: {} })])
    await this.store.patchPlayer(code, who, { photo: id })
    const l = await this.refresh(code)
    return { now: l.now, v: l.v, view: this.viewFor(l, who) }
  }
  /** Wishes for next year are nobody's business until they are opened, not even for somebody who has the id. */
  async media(id: string) { const m = await this.store.getMedia(id); return m?.kind === 'wish' ? null : m }

  // ---------- the host ----------
  /**
   * The host's private link. It has no code in it: whichever show is on the TV right now is the one. A phone that already has a seat
   * there keeps it and gets the buttons; a new phone is told the code and the key it joins with. No TV yet: the phone asks again.
   */
  async crown(b: { word: string; pass?: string }) {
    if (!opensHost(b.word, this.hostLink)) throw new Oops("This host link isn't right. Scan the code on the TV to join as a player.", 403)
    const mine = readPass(this.secret, b.pass), on = await this.store.onTv(TV_ON_MS)
    const code = mine && on.includes(mine.code) ? mine.code : on[0]
    if (!code) return { now: await this.store.now(), wait: true }
    const l = await this.need(code), me = mine?.code === code && l.players.find(p => p.id === mine.who && !p.removed)
    if (!me) return { now: l.now, code, hostKey: l.state.hostKey }
    if (!me.host) { await this.store.patchPlayer(code, me.id, { host: true }); await this.refresh(code) }
    return { now: l.now, code, pass: b.pass }
  }

  async pin(b: { pass: string; pin: string }): Promise<Reply> {
    const { code, who } = this.who(b.pass)
    const l = await this.need(code)
    if (String(b.pin) !== l.state.pin) { await new Promise(r => setTimeout(r, 800)); throw new Oops("That PIN isn't right.", 403) }
    await this.store.patchPlayer(code, who, { host: true })
    const n = await this.refresh(code)
    return { now: n.now, v: n.v, view: this.viewFor(n, who) }
  }

  async host(b: { pass: string; cmd: HostCmd | { c: 'remove' | 'away' | 'back'; id: string } | { c: 'team'; id: string; team: number } | { c: 'fix'; id: string; points: number; k?: string } | { c: 'bots'; n: number } | { c: 'makeHost'; id: string } | { c: 'dropPhotos' }; phaseId?: string }): Promise<Reply> {
    const { code, who } = this.who(b.pass)
    const isHost = (l: Loaded) => who === 'tv' || l.players.some(p => p.id === who && p.host && !p.removed)
    for (let tries = 0; tries < 5; tries++) {
      const l = await this.need(code)
      if (!isHost(l)) throw new Oops('Only the host can do that.', 403)
      const { cmd } = b
      const s = l.state
      // a double tap, or a tap that crossed with the timer, must not skip a screen
      if (['next', 'skip', 'endgame', 'finale', 'break', 'play'].includes(cmd.c) && b.phaseId && b.phaseId !== s.phase.id) return { now: l.now, v: l.v, view: this.viewFor(l, who) }
      const done = (n: Loaded): Reply => ({ now: n.now, v: n.v, result: 'ok', view: this.viewFor(n, who) })
      const commit = (state: Loaded['state'], extra: Partial<Change> = {}) => this.save(l, { state, awards: [], ...extra })
      let n: Loaded | null = null
      switch (cmd.c) {
        case 'remove': case 'makeHost': {
          await this.store.patchPlayer(code, cmd.id, cmd.c === 'remove' ? { removed: true } : { host: true })
          const f = await this.need(code)
          n = await this.save(f, { state: { ...f.state, results: recompute(f.state, f.sums, active(f.players)) }, awards: [] }); break
        }
        case 'team': {
          if (!(cmd.team >= 0 && cmd.team < s.teams.length)) throw new Oops('No such team.')
          const players = l.players.map(p => (p.id === cmd.id ? { ...p, team: cmd.team } : p))
          n = await commit({ ...s, results: recompute(s, l.sums, active(players)) }, { teams: { [cmd.id]: cmd.team } }); break
        }
        case 'away': case 'back': n = await commit({ ...s, missed: { ...s.missed, [cmd.id]: cmd.c === 'away' ? 99 : 0 } }); break
        case 'fix': {
          const pts = Math.max(-1000, Math.min(1000, Math.round(Number(cmd.points) || 0))), k = typeof cmd.k === 'string' ? cmd.k.slice(0, 24) : null
          // the same tap arriving twice over a weak connection counts once
          if (k && s.fixKeys?.includes(k)) { n = l; break }
          n = await commit({ ...s, fix: { ...s.fix, [cmd.id]: (s.fix[cmd.id] ?? 0) + pts }, ...(k ? { fixKeys: [...(s.fixKeys ?? []), k].slice(-30) } : {}) }, { awards: [{ game: 'fix', key: `fix:${l.v}`, player: cmd.id, points: pts, reason: 'fix' }] }); break
        }
        case 'break': n = await this.moveOn(code, s.phase.id, e => host(e, cmd)); break
        case 'bots': if (s.rehearsal) await this.addBots(code, Math.min(59, cmd.n)); n = await this.need(code); break
        case 'dropPhotos': {
          await this.store.dropMedia(code, ['selfie'])
          for (const p of l.players) if (p.photo) await this.store.patchPlayer(code, p.id, { photo: null })
          const f = await this.need(code); n = await this.save(f, { state: f.state, awards: [] }); break
        }
        case 'next': case 'skip': case 'endgame': case 'finale': case 'play': {
          if (cmd.c === 'next' && s.phase.kind === 'lobby' && !s.midnight && who !== 'tv' && l.now - l.tvSeen > TV_GONE_MS) throw new Oops('This show is not on the TV right now. Look at the laptop, and scan the code you see there.', 409)
          if (cmd.c === 'next' && s.rehearsal && s.phase.kind === 'lobby' && !s.midnight) { const k = fillers(active(l.players)); if (k) { await this.addBots(code, k); l.players = (await this.need(code)).players } }
          const c = host(this.env(l), cmd)
          if ('error' in c) throw new Oops(c.error, 409)
          n = await this.moveOn(code, s.phase.id, e => host(e, cmd)); break
        }
        default: {
          const c = host(this.env(l), cmd)
          if ('error' in c) throw new Oops(c.error, 409)
          n = await this.save(l, c)
        }
      }
      if (n) return done(n)
    }
    throw new Oops('The show is busy. Tap again.', 409)
  }

  /** Rehearsal: the TV calls this now and then, and the pretend players whose time has come answer. */
  async bots(b: { pass: string }): Promise<Reply> {
    const { code, who } = this.who(b.pass)
    if (who !== 'tv') throw new Oops('no', 403)
    const l = await this.need(code)
    const { phase } = l.state
    // a screen without a timer (Act It Out waits for its actor) counts as 20 seconds
    if (l.state.rehearsal && phase.pausedAt === null && (phase.endsAt !== null || phase.accepting)) {
      const len = (phase.endsAt ?? phase.opensAt + 20_000) - phase.opensAt
      for (const p of active(l.players).filter(p => p.bot)) for (const a of this.botPlan(l, p)) {
        const at = phase.opensAt + a.at * len
        if (at > l.now || l.subs.some((s: Sub) => s.player === p.id && s.key === (a.key === 'draw' ? 'd' : a.key))) continue
        await this.sendAs(code, p.id, { phaseId: phase.id, key: a.key, value: a.value, at })
      }
    }
    return { now: l.now }
  }
  botPlan(l: Loaded, p: Player) {
    const rng = makeRng(l.state.seed, l.state.phase.id, p.id)
    if (l.state.phase.kind === 'tutorial') return [{ key: 'a', value: true, at: 0.2 + 0.3 * rng() }]
    const m = moduleOf(l.state)
    return m ? m.bot(ctx(this.env(l)), l.state.game, p, rng) : []
  }
  /** The laptop died: another one carries on with the same show, for whoever knows its four letters and the host's four numbers. */
  async tv(b: { code: unknown; pin: unknown }) {
    const l = typeof b.code === 'string' ? await this.store.load(b.code.trim().toUpperCase()) : null
    if (!l || String(b.pin) !== l.state.pin) { await new Promise(r => setTimeout(r, 800)); throw new Oops("Those letters and numbers don't fit together. They are on the host's phone: Host, Evening.", 403) }
    const pass = makePass(this.secret, l.state.code, 'tv')
    return { ...(await this.hello(pass)), pass }
  }

  // ---------- what stays after the show ----------
  /** The time capsule: a wish or a prediction for 2027. Without `text` it only tells the writer what they wrote. */
  async wish(b: { pass: string; text?: unknown }) {
    const { code, who } = this.who(b.pass)
    const l = await this.need(code)
    if (who === 'tv' || !l.players.some(p => p.id === who && !p.removed)) throw new Oops('Please join again.', 410)
    const id = wishId(this.secret, code, who)
    if (b.text === undefined) return { now: l.now, text: (await this.store.getMedia(id))?.body ?? null }
    const text = cleanText(b.text, WISH_MAX)
    if (text.length < 2) throw new Oops('Write a few words first.')
    if (isRude(text)) throw new Oops('Please keep it family-friendly.')
    await this.store.putMedia(code, { id, kind: 'wish', owner: who, body: text, meta: {} })
    return { now: l.now, text }
  }

  /** The family photo from the host's phone. It goes up on the TV at the end of the show, and on the keepsake page. */
  async group(b: { pass: string; large: unknown }): Promise<Reply> {
    const { code, who } = this.who(b.pass)
    const { large } = b
    if (typeof large !== 'string' || large.length > 1_400_000 || !/^[A-Za-z0-9+/=]+$/.test(large) || !(large.startsWith('/9j/') || large.startsWith('UklG'))) throw new Oops('That picture did not work. Take another one.')
    let l = await this.need(code)
    if (who !== 'tv' && !l.players.some(p => p.id === who && p.host && !p.removed)) throw new Oops('Only the host can do that.', 403)
    const id = newId(15)
    await this.store.putMedia(code, { id, kind: 'group', owner: who, body: large, meta: { at: l.now } })
    for (let i = 0; i < 5; i++) {
      const next = await this.save(l, { state: withPhoto(l.state, id, l.now), awards: [] })
      if (next) { l = next; break }
      l = await this.need(code)
    }
    return { now: l.now, v: l.v, result: 'ok', view: this.viewFor(l, who) }
  }

  /** The address of the keepsake page, once the winner is known. */
  async keepsake(b: { pass: string }) {
    const { code } = this.who(b.pass)
    const l = await this.need(code)
    return { now: l.now, path: ['after', 'finale.photo'].includes(l.state.phase.kind) ? `/keepsake/${keepToken(this.secret, code)}` : null }
  }
  /** Everything on the page. 'none': no such page. 'early': the show is still on. */
  async keepsakePage(token: string) {
    const code = readKeepToken(this.secret, token), l = code && (await this.store.load(code))
    if (!l) return 'none'
    return (await keepsakeOf(l, await this.store.listMedia(l.state.code, ['group', 'wish']), id => this.store.getMedia(id))) ?? 'early'
  }
}
