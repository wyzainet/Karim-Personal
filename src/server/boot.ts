import { LocalLive, SupabaseLive } from './live'
import { MemoryStore } from './memory'
import { PostgresStore, supabaseRpc } from './postgres'
import { Service } from './service'

interface Boot { service: Service; local: LocalLive | null }
const g = globalThis as unknown as { __show?: Boot }

/** With Supabase settings present this is the real show; without them everything runs in this one process, for trying things out. */
export function boot(): Boot {
  if (g.__show) return g.__show
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key, SHOW_SECRET: secret } = process.env
  const build = process.env.VERCEL_DEPLOYMENT_ID ?? 'local'
  if (url && key && secret) return (g.__show = { service: new Service(new PostgresStore(supabaseRpc(url, key, secret)), new SupabaseLive(url, key), secret, build), local: null })
  if (process.env.VERCEL) throw new Error('SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SHOW_SECRET must be set')
  const local = new LocalLive()
  return (g.__show = { service: new Service(new MemoryStore(), local, 'only-for-this-computer', build), local })
}
