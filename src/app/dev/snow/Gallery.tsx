'use client'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { GAME_INFO } from '@/engine/info'
import { TEAMS } from '@/engine/teams'
import { GAME_ORDER, type GameId, type PublicPlayer } from '@/engine/types'
import { ANIMALS, HATS as PARTY, TINTS } from '@/ui/critter/looks'
import { Ctx } from '@/ui/live/useShow'
import { Face } from '@/ui/kit/Face'
import { Backdrop, BackdropHost, Bar, Board, Fit, Globe, hatFor, Knit, Mound, Mug, Patch, Plus, Puff, ready, Rope, Scarf, Sprite, Sweater, TeamScarf, type Place } from '@/ui/snow'
import snow from '@/ui/snow/snow.module.css'
import { Answers, Clock, Confetti, Crowd, CrowdStrip, Question, Tag, useStart } from '@/ui/tv/parts'
import * as Frames from '@/ui/tv/Frames'

const NAMES = ['Sami', 'Grandma Salma', 'Rima', 'Nour', 'Uncle Ziad', 'Maya', 'Grandpa Fouad', 'Lynn', 'Nabil', 'Yara', 'Tarek', 'Aunt Hala', 'Omar', 'Dana', 'Walid', 'Tala', 'Rami', 'Joumana', 'Fares', 'Aya', 'Bassem', 'Nour', 'Hadi', 'Layal', 'Kinan', 'Mira', 'Adam', 'Rasha', 'Jad', 'Sirine']
const LONG = ['Abdel Rahman M', 'Marie-Therese', 'Aunt Wadiaa', 'Grandpa Mohamad', 'WWWWWWWWWWWWWW', 'Ali']
const people = (n: number, long: boolean, teams: number): PublicPlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: long ? LONG[i % 6]! : NAMES[i % 30]! + (i >= 30 ? ` ${'BCD'[Math.floor(i / 30) - 1]}` : ''), look: { animal: ANIMALS[(i * 5) % 16]!, hat: PARTY[(i * 3) % 8]!, tint: TINTS[(i * 7) % 8]! }, photo: null, gen: 'grown', team: i % teams } as unknown as PublicPlayer))

type Q = Record<string, string | undefined>
/** A pretend server: one screen that started just now. */
function fake(q: Q) {
  const n = Number(q.n ?? 30), teams = TEAMS.slice(0, Number(q.teams ?? Math.min(6, Math.max(2, Math.round(n / 6))))), ps = people(n, !!q.long, teams.length), view = q.view ?? 'kit', game = (q.game ?? 'clash') as GameId, start = Date.now() + 400 - Number(q.t ?? 0)
  const info = { game, ...GAME_INFO[game] }, secs = Number(q.secs ?? 20)
  const total = (i: number) => Math.max(0, Math.round((2600 - i * 2200 / Math.max(8, n) - (i * 37) % 90) / 50) * 50)
  const order = ps.map((_, i) => i), was = order.slice().sort((a, b) => a + ((a * 7) % 9) - (b + ((b * 7) % 9)))
  const data: Record<string, unknown> = {
    title: { game, info, ready: [], short: false }, tutorial: { game, info, ready: [], short: false }, ready: { game, info, ready: [], short: false },
    winners: { game, info, result: { topPlayers: ps.filter((p, i) => (q.team ? (p.team ?? 9) < Number(q.team) : i < Number(q.tops ?? 1))).map(p => p.id), topTeams: q.team || q.share ? teams.map((_, i) => i).slice(0, Number(q.team ?? q.share)) : [Number(q.best ?? 2) % teams.length], extra: q.extra ? { title: 'Generation Cup', text: 'the Legends' } : undefined }, last: false },
    board: { rows: order.map(i => ({ id: ps[i]!.id, total: total(i), right: 24 - Math.floor(i / 3), place: q.ties && i === 2 ? 2 : i + 1, before: q.first ? i + 1 : was.indexOf(i) + 1, trophies: i < 2 ? 1 : 0, gain: [450, 300, 600, 250, 100, 700, 350, 200][i % 8] })), teamRows: teams.map((_, i) => ({ team: i, total: 17 - i * 2, place: i + 1, trophies: 0, gain: teams.length - i })), next: { game: 'act', ...GAME_INFO.act }, left: 3, lastGame: 'who' },
    break: { until: start + Number(q.left ?? 900) * 1000, next: { game: 'act', ...GAME_INFO.act }, secrets: [{ q: 'What did you believe as a child?', a: 'That the moon was following our car', by: 'p1' }] },
  }[view as 'title'] ?? {}
  const kind = q.practice || view === 'parts' ? `${game}.pick` : view
  const phase = { id: `1-${kind}`, n: 1, kind, startsAt: start, opensAt: start + 1300, endsAt: start + 1300 + secs * 1000, closesAt: null, accepting: true, punch: 0, say: [], pausedAt: null, pauseWhy: null, resumeAt: null, allIn: false, practice: !!q.practice }
  const v = { who: 'tv', code: 'KMTR', phase, level: 5, data, people: ps, teams: ['lobby', 'welcome'].includes(view) ? [] : teams, rehearsal: false, tvDelay: 0, midnight: null, midnightAt: start + 7_200_000, answered: ps.slice(0, Number(q.in ?? Math.floor(n * 0.7))).map(p => p.id), waiting: n, hostJoined: true, hostKey: null }
  const snap = { view: view === 'lobby' ? { ...v, people: ps.map(p => ({ ...p, team: null })) } : v, live: {}, link: 'ok', sent: {}, error: null }
  return { get: () => snap, subscribe: () => () => {}, now: () => Date.now(), onReact: () => () => {}, host: async () => {}, op: async () => {}, check: async () => {} }
}

export function Gallery({ q }: { q: Q }) {
  const [on, set] = useState(false)
  useEffect(() => { void ready().then(() => set(true)) }, [])
  return <div style={{ position: 'relative', width: 1920, height: 1080, overflow: 'hidden', fontSize: 40, lineHeight: 1.2 }}>{on && <Inside q={q} />}</div>
}
function Inside({ q }: { q: Q }) {
  const c = useMemo(() => fake(q), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.body.dataset.ready = '1' }, [])
  const V = VIEWS[q.view ?? 'kit'] ?? (() => null)
  return <Ctx.Provider value={c as never}><BackdropHost><V q={q} /></BackdropHost></Ctx.Provider>
}
const Dark = ({ children }: { children: ReactNode }) => <div style={{ position: 'absolute', inset: 0, background: '#33477f' }}>{children}</div>

const VIEWS: Record<string, (p: { q: Q }) => ReactNode> = {
  kit: () => {
    const ps = people(12, false, 6)
    return (
      <Dark>
        <Board kind="plank" x={20} y={20} w={620} h={130}>It has never looked better.</Board><Board kind="tag" x={660} y={20} w={260} h={96}>Grandma Salma</Board><Board kind="arrow" x={20} y={160} w={620} h={120}>Point your camera here</Board>
        <Board kind="panel" x={20} y={300} w={620} h={250}>Who is most likely to water a plastic plant for two years?</Board><Board kind="slab" x={20} y={560} w={620} h={120} font="num">COFFEE POT</Board><Board kind="plank" font="display" tone="amber" x={660} y={130} w={360} h={150}>The Cool Cucumber</Board>
        <Knit text="Snow Day" x={940} y={20} w={420} fringe={26} trim="#ffc24d" /><Knit lines={['Trivia', 'Race']} x={1040} y={150} w={420} fringe={26} trim="#ffc24d" bg="#23573f" />
        {TEAMS.map((t, i) => <TeamScarf key={i} team={t} w={420} x={1480} y={20 + i * 84} />)}
        {GAME_ORDER.map((g, i) => <Patch key={g} game={g} size={130} x={660 + i * 136} y={400} />)}
        <Plus n={100} reason="Right answer" x={660} y={540} /><Plus n={50} x={940} y={550} w={180} /><Plus n={50} reason="Quick" x={1130} y={550} w={200} />
        {(['rest', 'wave', 'cheer', 'out'] as const).map((p, i) => <Sweater key={p} p={ps[i]!} teams={TEAMS} w={190} pose={p} hat={hatFor(i)} x={20 + i * 230} y={760} />)}
        {ps.map((p, i) => <Face key={p.id} p={p} size={[46, 64, 90, 118][i % 4]!} teams={TEAMS} />)}
        {TEAMS.map((t, i) => <Mug key={i} team={t} n={17 - i} size={150} x={960 + (i % 3) * 160} y={760 + Math.floor(i / 3) * 160} />)}
        <Globe w={360} x={1500} y={600}><svg viewBox="0 0 400 400"><circle cx="200" cy="230" r="70" fill="#ffc24d" /></svg></Globe>
        <Mound w={500} h={70} x={960} y={1010} /><Bar color="#2EE6A8" w={440} x={1470} y={540} /><Rope x={1470} y2={300} /><Sprite n="goat" w={150} x={1340} y={600} flip />
        <div style={{ position: 'absolute', left: 660, top: 690, background: '#13204a' }}><Fit w={280} h={60} max={60}>Fits in here</Fit></div>
        <div style={{ position: 'absolute', left: 1340, top: 760 }}><Face p={ps[5]!} size={140} teams={TEAMS} crowned /></div>
      </Dark>
    )
  },
  parts: ({ q }) => <><Backdrop n={(q.n2 as Place) ?? 'slope'} dim={0.3} /><Question top="Question 1 of 12">{q.long ? "Before phones had contacts, how did grandma remember everyone's number, birthday, blood type and favourite dessert?" : "Before phones had contacts, how did grandma remember everyone's number?"}</Question><Clock melt={7000} /><Answers choices={q.long ? ['A little notebook by the phone in the kitchen drawer', 'She wrote them all on the fridge with a marker', 'Encyclopaedia Britannica', 'No'] : ['A little notebook by the phone', 'She wrote them on the fridge', 'She called the neighbour', 'She never forgot one']} {...(q.right ? { right: 0, at: 1500, picked: [['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p12', 'p13'], ['p14'], [], ['p15', 'p16']] } : {})} /><CrowdStrip /></>,
  drop: () => <Drop />,
  crowd: ({ q }) => <><Backdrop n="square" dim={0.4} /><Crowd people={people(Number(q.n ?? 30), !!q.long, 6)} w={1780} h={900} /></>,
  place: ({ q }) => <Backdrop n={(q.n2 as Place) ?? 'night'} blur={!!q.blur} dim={Number(q.dim ?? 0)} />,
  scarf: ({ q }) => <><Backdrop n="square" /><Scarf k={Number(q.k ?? 0)} cover={4000} /></>,
  ...Object.fromEntries((['LobbyTv', 'Welcome', 'Teams', 'Seats', 'Title', 'Tutorial', 'Ready', 'Winners', 'Board', 'Break', 'After'] as const).map(k => [k === 'LobbyTv' ? 'lobby' : k.toLowerCase(), () => { const F = (Frames as unknown as Record<string, () => ReactNode>)[k]; return F ? <F /> : null }])),
}
function Drop() {
  const at = useStart()
  return <><Backdrop n="stage" /><Confetti /><div className={snow.drop} style={{ ...at(500), position: 'absolute', left: 660, top: 400 }}><Board w={600} h={180} font="display">Landed!</Board></div><Puff at={940} x={960} y={580} power={1.2} w={600} /><Tag game="act">Round 1 of 3</Tag></>
}
