/**
 * A crowd of real phone clients (the same code guests run) against the live site.
 * SITE=https://… SUPABASE_URL=… SUPABASE_PUBLISHABLE_KEY=… SHOW_SECRET=… npx tsx tests/live/crowd.ts 40 6
 *                                                                               phones ^  ^ minutes
 * The database access is only used to ask the games what a pretend guest would answer.
 */
export {}
const SITE = process.env.SITE!, N = Number(process.argv[2] ?? 40), MINUTES = Number(process.argv[3] ?? 6), SHORT = process.argv[4] ?? ''
const g = globalThis as any
const noop = () => {}
g.document = { visibilityState: 'visible', addEventListener: noop, removeEventListener: noop }
g.window = Object.assign(g.window ?? {}, { addEventListener: noop, removeEventListener: noop })
g.location = { reload: noop }
const raw = globalThis.fetch
const calls: Record<string, number[]> = {}
let failed = 0
g.fetch = async (u: any, o: any) => {
  if (typeof u !== 'string' || !u.startsWith('/')) return raw(u, o)
  const op = (() => { try { return JSON.parse(o.body).op ?? u } catch { return u } })()
  const t = performance.now()
  try { const r = await raw(SITE + u, o); if (r.status >= 500) failed++; return r } catch (e) { failed++; throw e } finally { (calls[op] ??= []).push(performance.now() - t) }
}
const { ShowClient, api } = await import('../../src/ui/live/client')
const { Service } = await import('../../src/server/service')
const { PostgresStore, supabaseRpc } = await import('../../src/server/postgres')
const { LocalLive } = await import('../../src/server/live')
const { active } = await import('../../src/engine/show')
const { GENERATIONS } = await import('../../src/content/types')
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SHOW_SECRET } = process.env
const store = new PostgresStore(supabaseRpc(SUPABASE_URL!, SUPABASE_PUBLISHABLE_KEY!, SHOW_SECRET!))
const brain = new Service(store, new LocalLive(), SHOW_SECRET!, 'crowd')
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const pct = (a: number[]) => { const s = [...a].sort((x, y) => x - y), q = (p: number) => Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0); return `n=${s.length} half=${q(.5)} most(95%)=${q(.95)} worst=${q(1)} ms` }

const room = await api<any>('create', { rehearsal: false }, 15000)
const code = room.view.code
console.log('room', code, 'phones', N)
const tv = new ShowClient<any>(room.pass, 'tv'); tv.start()
const phones: { id: string; c: InstanceType<typeof ShowClient<any>> }[] = []
const joinT: number[] = []
await Promise.all(Array.from({ length: N }, async (_, i) => {
  await wait(i * 120)
  const t = performance.now()
  for (let k = 0; k < 3; k++) try {
    const r = await api<any>('join', { code, name: `Guest ${String.fromCharCode(65 + (i % 26))}${i}`, gen: GENERATIONS[i % 4], hostKey: i ? undefined : room.view.hostKey }, 15000)
    joinT.push(performance.now() - t)
    const c = new ShowClient<any>(r.pass, 'phone'); c.start(); phones.push({ id: r.id, c }); return
  } catch (e) { console.log('join', i, (e as Error).message); await wait(500) }
}))
console.log('joining', pct(joinT))
await wait(3000)
console.log('live channels up', phones.filter(p => (p.c as any).channelUp).length, 'of', phones.length, 'tv', (tv as any).channelUp)

const late: Record<'phone' | 'tv', number[]> = { phone: [], tv: [] }
const byPhase: Record<string, { kind: string; at: number[] }> = {}
const watch = (c: any, who: 'phone' | 'tv') => { let last = ''; c.subscribe(() => { const p = c.get().view?.phase; if (p && p.id !== last) { if (last) { const d = c.now() - p.startsAt; late[who].push(Math.max(0, d)); (byPhase[p.id] ??= { kind: p.kind, at: [] }).at.push(d) } last = p.id } }) }
phones.forEach(p => watch(p.c, 'phone')); watch(tv, 'tv')
const results: Record<string, number> = {}
const sendT: number[] = []
let done = '', kinds: string[] = []
const end = Date.now() + MINUTES * 60_000
if (SHORT) for (const game of ['likely', 'clash', 'who', 'act', 'bluff', 'doodle']) await tv.host({ c: 'plan', game, short: true } as any).catch(e => console.log(e.message))
await tv.host({ c: 'next' }).catch(e => console.log('start', e.message))
while (Date.now() < end) {
  await wait(100)
  const p = tv.get().view?.phase
  if (!p || p.id === done) continue
  done = p.id; kinds.push(`${p.kind}${p.practice ? '*' : ''}`)
  if (p.kind === 'after') { await wait(4000); break }
  const l = (await store.load(code))!
  if (l.state.phase.id !== p.id) { done = ''; continue }
  if (p.closesAt === null) { setTimeout(() => { if (tv.get().view?.phase.id === p.id) void tv.host({ c: 'next' }).catch(noop) }, 4000); if (!p.accepting) continue }
  for (const pl of active(l.players)) for (const a of brain.botPlan(l, pl)) {
    const c = phones.find(x => x.id === pl.id)?.c
    if (!c) continue
    const span = (p.endsAt ?? p.opensAt + 8000) - p.opensAt
    const at = p.opensAt + 150 + a.at * Math.min(span, 60_000) - c.now()
    setTimeout(async () => { if (c.get().view?.phase.id !== p.id) return; const t = performance.now(); const r = await c.send(a.key, a.value); sendT.push(performance.now() - t); results[r.result] = (results[r.result] ?? 0) + 1 }, at)
  }
}
const spread = Object.values(byPhase).filter(b => b.at.length > N * 0.8).map(b => Math.max(...b.at) - Math.min(...b.at))
console.log('screens', kinds.length, kinds.join(' '))
console.log('phones turn the page late by', pct(late.phone), '| never late (<=20ms):', Math.round(100 * late.phone.filter(x => x <= 20).length / late.phone.length) + '%')
console.log('tv turns the page late by', pct(late.tv))
console.log('first to last phone on the same screen', pct(spread))
console.log('answers', JSON.stringify(results), pct(sendT))
for (const op in calls) console.log('  ', op, pct(calls[op]!))
console.log('failed calls', failed, '| links not ok at the end', phones.filter(p => p.c.get().link !== 'ok').length)
phones.forEach(p => p.c.stop()); tv.stop()
process.exit(0)
