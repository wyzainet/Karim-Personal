import { boot } from '@/server/boot'
import type { LiveMessage } from '@/server/live'

/** Live updates when the show runs on one computer. On Vercel, Supabase does this job. */
export async function GET(req: Request) {
  const { local } = boot()
  const topic = new URL(req.url).searchParams.get('topic') ?? ''
  if (!local) return new Response('Not here', { status: 404 })
  const enc = new TextEncoder()
  let stop = () => {}
  const body = new ReadableStream({
    start(c) {
      const send = (m: LiveMessage) => { try { c.enqueue(enc.encode(`data: ${JSON.stringify({ event: m.event, payload: m.payload })}\n\n`)) } catch { stop() } }
      const beat = setInterval(() => { try { c.enqueue(enc.encode(': hi\n\n')) } catch { stop() } }, 10_000)
      stop = () => { clearInterval(beat); local.bus.off(topic, send) }
      local.bus.on(topic, send)
      req.signal.addEventListener('abort', stop)
      c.enqueue(enc.encode(': open\n\n'))
    },
    cancel() { stop() },
  })
  return new Response(body, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } })
}
