import type { Award, Player, PlayerId, RoomState, Sub, Sum } from '@/engine/types'

export interface Loaded { state: RoomState; v: number; players: Player[]; subs: Sub[]; sums: Sum[]; now: number; tvSeen: number }
export interface Media { id: string; kind: string; owner: PlayerId; body: string; meta: Record<string, unknown> }

/** Where a night is kept. Two versions: Postgres for the real show, memory for tests and trying it on one computer. */
export interface Store {
  now(): Promise<number>
  create(state: RoomState): Promise<boolean>
  load(code: string): Promise<Loaded | null>
  /** stop accepting answers for this screen, then read everything; null if the show has already moved on */
  close(code: string, phaseId: string): Promise<Loaded | null>
  /** save a new screen only if nobody else changed the room first */
  commit(code: string, v: number, c: { state: RoomState; awards?: Award[]; teams?: Record<PlayerId, number | null> }): Promise<boolean>
  submit(code: string, s: { phaseId: string; player: PlayerId; key: string; value: unknown; mode: 'first' | 'last'; at: number }): Promise<'ok' | 'closed' | 'paused' | 'moved'>
  addPlayer(code: string, p: Player): Promise<'ok' | 'name'>
  patchPlayer(code: string, id: PlayerId, patch: Partial<Pick<Player, 'name' | 'look' | 'photo' | 'gen' | 'team' | 'secrets' | 'host' | 'removed'>>): Promise<'ok' | 'name'>
  /** shows with an open TV page, heard from in the last `ms`: the one with the most real guests first, then the newest */
  onTv(ms: number): Promise<string[]>
  /** note a sign of life and return the room's version, cheaply */
  seen(code: string, who: PlayerId | 'tv', hidden: boolean): Promise<{ now: number; v: number } | null>
  putMedia(code: string, m: Media, rev?: number): Promise<void>
  getMedia(id: string): Promise<Media | null>
  listMedia(code: string, kinds: string[]): Promise<Omit<Media, 'body'>[]>
  dropMedia(code: string, kinds: string[]): Promise<void>
}
