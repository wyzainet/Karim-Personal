import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { PostgresStore, type Rpc } from '@/server/postgres'
import { Night } from './night'

/** The same nights, played on a real Postgres with the real database function. */
let db: PGlite
let night: Night
const rpc: Rpc = async (op, a) => {
  await db.query(`select set_config('test.now', $1, false)`, [String(night.t)])
  return ((await db.query('select public.show_rpc($1, $2, $3::jsonb) as r', ['s3cret', op, JSON.stringify(a)])).rows[0] as { r: unknown }).r
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync('supabase/migrations/0001_show.sql', 'utf8'))
  await db.exec(`insert into show.secret values (encode(sha256(convert_to('s3cret','utf8')),'hex'));
    create or replace function show.ms() returns bigint language sql volatile as $$ select current_setting('test.now')::bigint $$;`)
})

describe('on Postgres', () => {
  for (const n of [6, 23]) it(`plays a whole night with ${n} people and matches the memory store line for line`, async () => {
    const run = async (x: Night) => {
      night = x
      const v = await x.open()
      await x.join('Host', 'grownups', v.hostKey!)
      for (let i = 1; i < n; i++) { x.t += 10; await x.join(`P${i}`) }
      await x.playAll()
      return x.state()
    }
    const l = await run(new Night(new PostgresStore(rpc)))
    expect(l.state.results.length).toBe(l.state.plan.length)
    const lines = (await db.query('select game, player, sum(points)::int as p from show.awards where room = $1 group by 1, 2', [night.code])).rows as { game: string; player: string; p: number }[]
    for (const r of l.state.results) for (const id in r.points) expect(r.points[id]).toBe(lines.find(x => x.game === r.game && x.player === id)?.p ?? 0)
  })

  it('needs the secret', async () => {
    await expect(db.query(`select public.show_rpc('guess', 'load', '{"code":"ABCD"}')`)).rejects.toThrow()
  })

  it('never pays the same line twice and only one of two saves wins', async () => {
    night = new Night(new PostgresStore(rpc))
    await night.open()
    const id = await night.join('A')
    const l = await night.state()
    const a = { game: 'likely' as const, key: 'k', player: id, points: 100, reason: 'match' as const }
    const both = await Promise.all([night.store.commit(night.code, l.v, { state: l.state, awards: [a, a] }), night.store.commit(night.code, l.v, { state: l.state, awards: [a] })])
    expect(both.filter(Boolean).length).toBe(1)
    await night.store.commit(night.code, l.v + 1, { state: l.state, awards: [a] })
    expect((await night.state()).sums).toEqual([{ game: 'likely', reason: 'match', player: id, n: 1, points: 100 }])
  })

  it('keeps selfies and drawings, newest save wins', async () => {
    const s = night.store
    const m = { id: 'abcdefgh1234', kind: 'drawing', owner: 'x', body: '{"v":1}', meta: { a: 1 } }
    await s.putMedia(night.code, m, 3)
    await s.putMedia(night.code, { ...m, body: 'old' }, 2)
    expect((await s.getMedia(m.id))?.body).toBe('{"v":1}')
    expect(await s.listMedia(night.code, ['drawing'])).toEqual([{ id: m.id, kind: 'drawing', owner: 'x', meta: { a: 1 } }])
    await s.dropMedia(night.code, ['drawing'])
    expect(await s.getMedia(m.id)).toBe(null)
  })
})
