import { boot } from '@/server/boot'
import { Oops, type Service } from '@/server/service'

export const maxDuration = 20

const OPS = ['create', 'join', 'reclaim', 'check', 'advance', 'send', 'react', 'profile', 'secrets', 'pin', 'crown', 'host', 'bots', 'wish', 'group', 'keepsake', 'tv'] as const
type Op = (typeof OPS)[number]

/** Every action goes through one address, so one warm function serves the whole night. */
export async function POST(req: Request) {
  try {
    const b = (await req.json()) as { op: Op | 'peek' | 'hello'; [k: string]: unknown }
    const { service } = boot()
    let out: unknown
    if (b.op === 'peek') out = await service.peek(b.code)
    else if (b.op === 'hello') out = await service.hello(b.pass)
    else if (OPS.includes(b.op)) out = await (service[b.op] as (this: Service, x: unknown) => Promise<unknown>).call(service, b)
    else throw new Oops('Unknown action.')
    return Response.json(out, { headers: { 'cache-control': 'no-store' } })
  } catch (e) {
    if (e instanceof Oops) return Response.json({ error: e.message }, { status: e.status })
    console.error(e)
    return Response.json({ error: 'Something went wrong. Trying again…' }, { status: 503 })
  }
}
