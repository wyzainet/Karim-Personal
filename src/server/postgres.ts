import type { RoomState } from '@/engine/types'
import type { Loaded, Media, Store } from './store'

export type Rpc = (op: string, args: Record<string, unknown>) => Promise<unknown>

/** The real store. All rules about who may write what, and when, are inside the database function. */
export class PostgresStore implements Store {
  constructor(private rpc: Rpc) {}
  async onTv(ms: number) { return (await this.rpc('live', { ms })) as string[] }
  async now() { return ((await this.rpc('now', {})) as { now: number }).now }
  async create(state: RoomState) { return ((await this.rpc('create', { code: state.code, state })) as { ok: boolean }).ok }
  async load(code: string) { return (await this.rpc('load', { code })) as Loaded | null }
  async close(code: string, phaseId: string) { return (await this.rpc('close', { code, phaseId })) as Loaded | null }
  async commit(code: string, v: number, c: Parameters<Store['commit']>[2]) { return ((await this.rpc('commit', { code, v, state: c.state, awards: c.awards ?? [], teams: c.teams ?? {} })) as { ok: boolean }).ok }
  async submit(code: string, s: Parameters<Store['submit']>[1]) { return (await this.rpc('submit', { code, ...s })) as Awaited<ReturnType<Store['submit']>> }
  async addPlayer(code: string, player: Parameters<Store['addPlayer']>[1]) { return (await this.rpc('addPlayer', { code, player })) as 'ok' | 'name' }
  async patchPlayer(code: string, id: string, patch: object) { return (await this.rpc('patchPlayer', { code, id, patch })) as 'ok' | 'name' }
  async seen(code: string, who: string, hidden: boolean) { return (await this.rpc('seen', { code, who, hidden })) as { now: number; v: number } | null }
  async putMedia(code: string, m: Media, rev = 0) { await this.rpc('putMedia', { code, ...m, rev }) }
  async getMedia(id: string) { return (await this.rpc('getMedia', { id })) as Media | null }
  async listMedia(code: string, kinds: string[]) { return (await this.rpc('listMedia', { code, kinds })) as Omit<Media, 'body'>[] }
  async dropMedia(code: string, kinds: string[]) { await this.rpc('dropMedia', { code, kinds }) }
}

/** Calls the database function over HTTPS. One quick retry for a dropped connection; reads and writes are all safe to repeat. */
export function supabaseRpc(url: string, key: string, secret: string): Rpc {
  const once = async (op: string, a: Record<string, unknown>, ms: number) => {
    // which shows are on a TV right now is a function of its own (0002_host_link.sql)
    const [fn, body] = op === 'live' ? ['show_live', { p_secret: secret, p_ms: a.ms }] : ['show_rpc', { p_secret: secret, p_op: op, a }]
    const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
      method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms), cache: 'no-store',
    })
    if (!res.ok) throw new Error(`database ${op} ${res.status}: ${(await res.text()).slice(0, 200)}`)
    return res.json()
  }
  return async (op, a) => {
    try { return await once(op, a, 2500) } catch (err) {
      // a commit may have gone through before the line dropped; repeating it then simply reports "someone else changed it"
      if (err instanceof Error && err.message.startsWith('database')) throw err
      return once(op, a, 4000)
    }
  }
}
