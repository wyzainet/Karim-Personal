import { EventEmitter } from 'node:events'

export interface LiveMessage { topic: string; event: 'view' | 'live' | 'react'; payload: unknown }
export type LiveInfo = { kind: 'supabase'; url: string; key: string; topic: string } | { kind: 'sse'; topic: string }

/** Sends a private message to one device's channel. Losing one is never fatal: devices also check in over HTTP. */
export interface Live { publish(m: LiveMessage[]): Promise<void>; info(topic: string): LiveInfo }

export class LocalLive implements Live {
  bus = new EventEmitter().setMaxListeners(500)
  async publish(ms: LiveMessage[]) { for (const m of ms) this.bus.emit(m.topic, m) }
  info(topic: string): LiveInfo { return { kind: 'sse', topic } }
}

export class SupabaseLive implements Live {
  constructor(private url: string, private key: string) {}
  info(topic: string): LiveInfo { return { kind: 'supabase', url: this.url, key: this.key, topic } }
  async publish(ms: LiveMessage[]) {
    if (!ms.length) return
    const body = JSON.stringify({ messages: ms.map(m => ({ topic: m.topic, event: m.event, payload: m.payload, private: false })) })
    const once = () => fetch(`${this.url}/realtime/v1/api/broadcast`, { method: 'POST', headers: { apikey: this.key, 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(1500), cache: 'no-store' })
    try {
      const r = await once()
      if (r.ok || r.status < 500) { if (!r.ok) console.error('live', r.status, (await r.text()).slice(0, 200)); return }
    } catch { /* try once more below */ }
    await new Promise(r => setTimeout(r, 150))
    try { await once() } catch (e) { console.error('live update failed', e instanceof Error ? e.message : e) }
  }
}
