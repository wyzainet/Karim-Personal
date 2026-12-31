import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, ShowClient } from '@/ui/live/client'

const page = () => new Response('<!DOCTYPE html><title>Security Checkpoint</title>', { status: 403, headers: { 'content-type': 'text/html' } })
const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
afterEach(() => { vi.unstubAllGlobals() })

describe('a request that the protection stopped', () => {
  it('is asked again at once', async () => {
    let n = 0
    vi.stubGlobal('fetch', async () => (++n < 3 ? new Response('<!DOCTYPE html>', { status: 403, headers: { 'content-type': 'text/html', 'x-vercel-mitigated': 'challenge' } }) : json({ now: 1 })))
    expect(await api('check')).toEqual({ now: 1 })
    expect(n).toBe(3)
  })
})

describe('a page from the network in between', () => {
  it('counts as no connection, not as a no from the show', async () => {
    vi.stubGlobal('fetch', async () => page())
    const e = await api('check').catch(x => x)
    expect(e).toBeInstanceOf(ApiError)
    expect(e.status).toBe(503)
  })

  it('leaves the refusals of the show itself as they are', async () => {
    vi.stubGlobal('fetch', async () => json({ error: 'Only the host can do that.' }, 403))
    const e = await api('host').catch(x => x)
    expect([e.status, e.message]).toEqual([403, 'Only the host can do that.'])
  })

  it('never throws an answer away: it is sent again until it arrives', async () => {
    let n = 0
    vi.stubGlobal('fetch', async () => (++n < 4 ? page() : json({ result: 'ok', now: Date.now(), saved: 'B' })))
    const c = new ShowClient('pass', 'phone') as any
    c.set({ view: { who: 'phone', me: {}, phase: { id: 'p1', kind: 'clash.ask', startsAt: 0, closesAt: null, pausedAt: null } } })
    const r = await c.send('answer', 'B')
    expect(r.result).toBe('ok')
    expect(n).toBe(4)
    expect(c.get().sent.answer).toBe('B')
  })
})
