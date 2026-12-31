import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { PhoneView, TvView } from '@/engine/show'
import { fingerprint, HOST_LINK, opensHost } from '@/server/hostlink'
import { MemoryStore } from '@/server/memory'
import { Service } from '@/server/service'
import type { GameId } from '@/engine/types'
import { Night } from './night'

const WORD = 'a-long-random-word-for-the-tests'
const night = () => {
  const s = new MemoryStore(), n = new Night(s)
  s.clock = () => n.t
  n.svc = new Service(s, n.live, 'test-secret', 'dev', fingerprint(WORD))
  return n
}
const crown = (n: Night, pass?: string, word = WORD) => n.svc.crown({ word, pass }) as Promise<{ wait?: boolean; code?: string; hostKey?: string; pass?: string }>

describe("the host's private link", () => {
  it('only works with the right word, and only its fingerprint is in the code', async () => {
    expect(HOST_LINK).toMatch(/^[0-9a-f]{64}$/)
    expect(opensHost(HOST_LINK)).toBe(false)
    for (const x of ['', 'host', null, 5, WORD + '!']) await expect(night().svc.crown({ word: x as string })).rejects.toThrow('host link')
  })
  it('waits until a TV page is open, then lets the phone in as the host', async () => {
    const n = night()
    expect(await crown(n)).toMatchObject({ wait: true })
    await n.open()
    const r = await crown(n)
    expect(r.code).toBe(n.code)
    const id = await n.join('Host', 'grownups', r.hostKey)
    expect((await n.state()).players.find(p => p.id === id)!.host).toBe(true)
    // everybody with the code from the TV is a player
    const p = await n.join('Guest')
    expect((await n.state()).players.find(q => q.id === p)!.host).toBe(false)
  })
  it('makes a phone that already joined the host, in the same seat', async () => {
    const n = night(); await n.open()
    const id = await n.join('Me')
    expect(await crown(n, n.pass[id])).toMatchObject({ code: n.code, pass: n.pass[id] })
    const l = await n.state()
    expect(l.players).toHaveLength(1); expect(l.players[0]!.host).toBe(true)
  })
  it('takes the show with the guests when two TV pages are open, and forgets a closed one', async () => {
    const n = night(); await n.open(); const first = n.code
    await n.join('A'); await n.join('B')
    n.t += 1000; await n.open(); const second = n.code
    expect((await crown(n)).code).toBe(first)
    n.t += 60_000; await n.store.seen(second, 'tv', false)
    expect((await crown(n)).code).toBe(second)
  })
  it('asks the real database the same question', async () => {
    const db = new PGlite()
    for (const f of ['0001_show', '0002_host_link']) await db.exec(readFileSync(`supabase/migrations/${f}.sql`, 'utf8'))
    await db.exec(`insert into show.secret values (encode(sha256(convert_to('s3cret','utf8')),'hex'));
      insert into show.rooms (code, state, phase_id, accepting, paused, tv_seen, created_at) values ('OLDX','{}','1',false,false,show.ms()-90000,now()-interval '3 hours'),('FAMI','{}','1',false,false,show.ms(),now()-interval '1 hour'),('NEWX','{}','1',false,false,show.ms(),now()),('BOTS','{}','1',false,false,show.ms(),now()-interval '2 hours');
      insert into show.players (room,id,data,name_key,joined_at,seen_at) values ('FAMI','a','{"bot":false}','a',1,1),('BOTS','b','{"bot":true}','b',1,1),('BOTS','c','{"bot":true}','c',1,1);`)
    const r = await db.query(`select public.show_live('s3cret', 30000) as r`)
    expect((r.rows[0] as { r: string[] }).r).toEqual(['FAMI', 'NEWX', 'BOTS'])
    await expect(db.query(`select public.show_live('guess', 30000)`)).rejects.toThrow()
  })
})

describe('the host chooses the game', () => {
  const start = async (people = 9) => {
    const n = Night.memory(), v = await n.open()
    const host = await n.join('Host', 'grownups', v.hostKey!)
    for (let i = 1; i < people; i++) { n.t += 10; await n.join(`P${i}`) }
    const play = async (game: GameId) => (await n.svc.host({ pass: n.pass[host]!, cmd: { c: 'play', game }, phaseId: (await n.state()).state.phase.id })) as unknown as { view: PhoneView }
    const until = async (...kinds: string[]) => { for (let i = 0; i < 300; i++) { const k = (await n.state()).state.phase.kind; if (kinds.some(x => k === x || k.startsWith(`${x}.`))) return k; await n.step() } throw new Error(`never reached ${kinds}`) }
    return { n, host, play, until }
  }
  it('puts a game first from the lobby', async () => {
    const { n, play, until } = await start()
    await play('doodle')
    expect((await n.state()).state.phase.kind).toBe('lobby')
    await until('title')
    const { state } = await n.state()
    expect(state.plan[state.gi]!.game).toBe('doodle')
    expect(new Set(state.plan.map(p => p.game)).size).toBe(7)
  })
  it('starts any game from the leaderboard, and plays every game once in the end', async () => {
    const { n, play, until } = await start()
    await until('seats'); await play('bluff'); await until('board')
    // the leaderboard waits for the host
    const b = (await n.state()).state.phase
    expect(b.endsAt! - b.startsAt).toBeGreaterThan(60_000)
    await play('imposter')
    expect(((await n.svc.hello(n.tv)).view as TvView).data.game).toBe('imposter')
    await until('after')
    const { state } = await n.state()
    expect(state.results.map(r => r.game).slice(0, 2)).toEqual(['bluff', 'imposter'])
    expect(new Set(state.results.map(r => r.game)).size).toBe(7)
  }, 60_000)
  it('counts a game that is stopped for another one, and brings back one that had not begun', async () => {
    const { n, play, until } = await start()
    await until('seats'); await play('who'); await until('who')
    while ((await n.state()).state.practice || (await n.state()).state.phase.kind === 'ready') await n.step()
    await play('clash')
    let { state } = await n.state()
    expect(state.results.map(r => r.game)).toEqual(['who']); expect(state.plan[state.gi]!.game).toBe('clash'); expect(state.phase.kind).toBe('title')
    await play('likely')
    state = (await n.state()).state
    expect(state.plan[state.gi]!.game).toBe('likely'); expect(state.plan[state.gi + 1]!.game).toBe('clash')
    await expect(play('who')).rejects.toThrow('already')
    await expect(play('likely')).rejects.toThrow('right now')
  })
  it('is only for the host, and a double tap does nothing twice', async () => {
    const { n, host, until } = await start()
    await until('seats')
    const phaseId = (await n.state()).state.phase.id
    await expect(n.svc.host({ pass: n.pass[n.ids[1]!]!, cmd: { c: 'play', game: 'act' }, phaseId })).rejects.toThrow('Only the host')
    await n.svc.host({ pass: n.pass[host]!, cmd: { c: 'play', game: 'act' }, phaseId })
    await n.svc.host({ pass: n.pass[host]!, cmd: { c: 'play', game: 'doodle' }, phaseId })
    const { state } = await n.state()
    expect(state.plan[state.gi]!.game).toBe('act')
  })
})
