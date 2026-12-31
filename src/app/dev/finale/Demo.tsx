'use client'
/** The end of the show with made-up people. /dev/finale?s=award&a=cucumber&n=40&t=5000 (t: ms into the screen); add phone=1 for the phone, host=1 for the host's. */
import { useEffect, useMemo, useState } from 'react'
import type { Won } from '@/engine/awards'
import { AWARDS } from '@/engine/awards'
import { GAME_ORDER, type PublicPlayer } from '@/engine/types'
import { TEAMS } from '@/engine/teams'
import { ANIMALS, HATS, TINTS } from '@/ui/critter/looks'
import { Ctx } from '@/ui/live/useShow'
import { Stage as Phone } from '@/ui/phone/PhoneApp'
import { BackdropHost, ready } from '@/ui/snow'
import { Finale } from '@/ui/tv/Finale'
import { After } from '@/ui/tv/Frames'
import { useStageFit } from '@/ui/tv/stage'
import tv from '@/ui/tv/tv.module.css'

const NAMES = ['Nour', 'Grandma Salma', 'Grandpa Fouad', 'Abdel Rahman K', 'Nour', 'Ziad', 'Karma', 'Jad', 'Tala', 'Sami', 'Yara', 'Omar', 'Lynn', 'Rami', 'Dana', 'Fares', 'Maya', 'Walid', 'Hala', 'Rasha']
const people = (n: number): PublicPlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: NAMES[i % 20]! + (i >= 20 ? ` ${1 + Math.floor(i / 20)}` : ''), look: { animal: ANIMALS[(i * 7 + 15) % 16]!, hat: HATS[(i * 3) % 8]!, tint: TINTS[(i * 5) % 8]! }, photo: null, gen: 'grownups', team: i % Math.min(6, Math.max(2, Math.round(n / 5))) }))
const WHY: Record<string, Partial<Won>> = {
  halo: { why: '7 people believed this', quote: 'A VERY ANGRY GOAT' }, palette: { why: '5 votes for the best drawing', quote: 'A nervous egg on a diving board', art: 'demo' }, melted: { why: '4 votes for the worst drawing. It was meant to be', quote: 'A camel who is late for a wedding', art: 'demo' },
  poker: { why: '15 people never guessed whose secret this was', quote: 'My famous cake? From the shop on the corner, every single time.' }, crown: { why: '11 votes for', quote: 'Most likely to send you home with food in a labneh tub, then ask for the tub back' },
}

function make(q: URLSearchParams, t: number) {
  const get = (k: string, d: number) => Number(q.get(k) ?? d), s = q.get('s') ?? 'open', n = get('n', 12), ps = people(n), teams = TEAMS.slice(0, Math.min(6, Math.max(2, Math.round(n / 5)))), phone = q.has('phone'), k = get('k', 1)
  const id = q.get('a') ?? 'cucumber', def = AWARDS.find(a => a.id === id)!, won: Won = { id: ps[get('p', 3) % n]!.id, n: 5, why: 'Answered 6 times with less than a second left', award: id, title: def.title, ...WHY[id] }
  const step = (from: number) => ps.slice(from, from + k).map(p => p.id), steps = { third: step(2 * k), second: step(k), first: step(0) }
  const card = { title: q.get('title') ?? 'The Golden Whistle', why: q.get('why') ?? 'Was the referee once and still has friends', award: 'whistle', onTv: q.has('tv'), place: 12, of: n, total: 2350, right: 17, best: 'Generation Clash' }
  const punch = s === 'award' ? 3700 : ({ third: 3800, second: 4200, first: 5600 } as Record<string, number>)[s] ?? 0
  const data = {
    open: { trophies: ['cucumber', 'halo', 'fish', 'snail', 'crown', 'melted', 'poker', 'goat'] }, award: { i: 2, n: 8, award: won, line: def.line, trophies: [] },
    cabinet: { games: GAME_ORDER.slice(0, get('g', 6)).map((game, i) => ({ game, players: game === 'act' ? [] : ps.slice(i, i + 1 + (i % 3)).map(p => p.id), teams: game === 'act' ? teams.map((_, i) => i).slice(get('from', 1), get('from', 1) + get('share', 1)) : [], ...(game === 'clash' ? { extra: { title: 'Generation Cup', text: 'The Kids' } } : {}) })) },
    team: { mugs: teams.map((_, i) => ({ team: i, n: i < get('share', 0) ? 14 : [9, 14, 11, 12, 14, 8][i]! - (q.has('tie') || i !== 4 ? 0 : 3) })), top: q.has('share') ? teams.map((_, i) => i).slice(0, get('share', 1)) : q.has('tie') && teams.length > 4 ? [1, 4] : [1] },
    third: { third: steps.third, aka: 'The Golden Snail' }, second: { third: steps.third, second: steps.second, aka: 'The Human Encyclopaedia' }, first: { ...steps, points: { first: 4350, second: 4250, third: 3900 }, gap: 'By only 100 points!' }, photo: { photo: null, held: q.has('held') }, after: { photo: null }, break: { until: Date.now() + 9e5 },
  }[s] as object
  const mine = s === 'award' && q.has('won') ? { award: won } : s === 'first' && q.has('won') ? { won: true } : {}
  const startsAt = Date.now() - t, kind = ['after', 'break'].includes(s) ? s : `finale.${s}`
  const base = { code: 'SNOW', people: ps, teams, tvDelay: 0, midnight: q.has('mid') ? { mode: 'auto', since: Date.now() } : null, midnightAt: Date.now() + (q.has('mid') ? get('mid', 600) * 1000 : 1e7), rehearsal: false, level: 6, phase: { id: `1-${kind}`, n: 1, kind, startsAt, opensAt: startsAt, endsAt: null, closesAt: null, accepting: false, punch, say: [], pausedAt: null, pauseWhy: null, resumeAt: null, allIn: false, slow: false, practice: false } }
  const view = phone ? { ...base, who: 'phone', me: { ...ps[get('p', 3) % n]!, ...(q.has('selfie') ? { photo: 'photo' } : {}), host: q.has('host'), secrets: [] }, data: { part: s, ...(['photo', 'after'].includes(s) ? { card, photo: null } : s === 'break' ? data : { lookUp: true, ...mine, ...(q.has('won') ? { result: { mood: 'star', title: '' } } : {}) }) }, mine: {}, earned: null, total: 2350, right: 17, place: 12, sealed: !['photo', 'after', 'break'].includes(s), away: false, host: null } : { ...base, who: 'tv', data: { part: s, ...data } }
  const snap = { view, live: {}, link: 'ok', sent: {}, error: null }
  return { phone, s, client: { kind: phone ? 'phone' : 'tv', pass: '', get: () => snap, subscribe: () => () => {}, now: Date.now, touch() {}, react: () => true, onReact: () => () => {}, onNext: () => () => {}, send: async () => ({ result: 'ok' }), host: async () => ({}), check: async () => {}, op: async (op: string, b: { text?: string }) => (op === 'keepsake' ? { path: '/keepsake/' + '0a1b2c3d'.repeat(5) } : op === 'wish' ? { text: b.text ?? null } : {}) } }
}
function Screen({ s }: { s: string }) { const ref = useStageFit(); return <div className={tv.root}><div ref={ref} className={tv.stage}><BackdropHost>{s === 'after' ? <After /> : <Finale />}</BackdropHost></div></div> }

export function Demo() {
  const [t, go] = useState<number | null>(null)
  // &wait=1: picture scripts start the clock themselves, once everything is loaded: __go(ms)
  useEffect(() => { const q = new URLSearchParams(location.search); const all = q.has('phone') ? Promise.resolve() : ready(); (window as never as { __go: (ms: number) => unknown }).__go = ms => all.then(() => go(ms)); if (!q.has('wait')) go(Number(q.get('t') ?? 0)) }, [])
  const d = useMemo(() => (t === null ? null : make(new URLSearchParams(location.search), t)), [t])
  if (!d) return null
  return <Ctx.Provider value={d.client as never}>{d.phone ? <Phone /> : <Screen s={d.s} />}</Ctx.Provider>
}
