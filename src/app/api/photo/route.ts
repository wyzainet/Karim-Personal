import { boot } from '@/server/boot'
import { Oops } from '@/server/service'

/** A selfie, already shrunk on the phone: one small picture for lists, one larger for the TV. */
export async function POST(req: Request) {
  try {
    const b = (await req.json()) as { pass: string; small: string; large: string }
    return Response.json(await boot().service.photo(b.pass, b.small, b.large))
  } catch (e) {
    if (e instanceof Oops) return Response.json({ error: e.message }, { status: e.status })
    console.error(e)
    return Response.json({ error: 'The picture did not arrive. Trying again…' }, { status: 503 })
  }
}
