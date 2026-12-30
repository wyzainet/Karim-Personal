import { boot } from '@/server/boot'

/** Selfies, group photos and drawings. Ids are long and random, and a selfie never changes, so it is kept near the guests after the first request. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const m = /^[A-Za-z0-9-]{8,40}$/.test(id) ? await boot().service.media(id) : null
  if (!m) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })
  if (m.kind === 'selfie' || m.kind === 'group') {
    const type = m.body.startsWith('UklG') ? 'image/webp' : 'image/jpeg'
    return new Response(Buffer.from(m.body, 'base64'), { headers: { 'content-type': type, 'cache-control': 'public, max-age=86400, s-maxage=86400, immutable', 'x-content-type-options': 'nosniff' } })
  }
  // ?done=1 is asked once the paper has been collected; from then on a drawing never changes either
  const keep = new URL(req.url).searchParams.has('done')
  return new Response(m.body, { headers: { 'content-type': 'application/json', 'cache-control': keep ? 'public, max-age=86400, s-maxage=86400, immutable' : 'no-store' } })
}
