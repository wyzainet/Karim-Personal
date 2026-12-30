'use client'
/** Every phone screen with made-up data. /dev/phone shows them side by side, /dev/phone?s=right one at full size (&freeze=900 stops it 900 ms after the punchline). */
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { HostPanel, PhoneView } from '@/engine/show'
import { GAME_INFO } from '@/engine/info'
import { TEAMS } from '@/engine/teams'
import type { PublicPlayer } from '@/engine/types'
import { ANIMALS, HATS, TINTS } from '@/ui/critter/looks'
import { Btn, PersonPicker } from '@/ui/kit'
import { Ctx } from '@/ui/live/useShow'
import { Stage } from '@/ui/phone/PhoneApp'
import { Join } from '@/ui/phone/Join'
import { HostSheet } from '@/ui/phone/Host'
import { AnimalPicker, Selfie } from '@/ui/phone/Selfie'
import { Ask, Choices, Field, Locked, LookUp, Result, Sheet, Waiting } from '@/ui/phone/parts'

const NAMES = ['Karim', 'Teta Salma', 'Jeddo Fouad', 'Khalto Rima', 'Ammo Ziad', 'Nour + Adam', 'Karma', 'Jad', 'Tala', 'Sami', 'Yara', 'Omar', 'Lynn', 'Rami', 'Dana', 'Fares', 'Maya', 'Walid', 'Hala', 'Abdel Rahman', 'Rasha', 'Bassem', 'Joumana', 'Tarek', 'Lina', 'Kinan', 'Aya', 'Nabil', 'Sirine', 'Hadi', 'Rola', 'Majd', 'Zeina', 'Ghada', 'Tony', 'Mira', 'Anas', 'Layal', 'Khaled', 'Nadine']
const PEOPLE: PublicPlayer[] = NAMES.map((name, i) => ({ id: `p${i}`, name, look: { animal: ANIMALS[(i * 7 + 15) % 16]!, hat: HATS[(i * 3) % 8]!, tint: TINTS[(i * 5) % 8]! }, photo: null, gen: 'grownups', team: i % 6 }))
const FOUR = [{ id: 'a', label: 'A little notebook by the phone' }, { id: 'b', label: 'She wrote them on the fridge' }, { id: 'c', label: 'She called the neighbour' }, { id: 'd', label: 'She never forgot one' }]
const SEVEN = ['A POTATO WITH A HAT', "HIS MOTHER'S BEST SPOON", 'THE NEIGHBOUR', 'NINE GOATS', 'A VERY LONG LIE THAT JUST FITS', 'CHEESE', 'TWO LEFT SHOES'].map((label, i) => ({ id: 'abcdefg'[i]!, label }))
const E = { right: { reason: 'correct', label: 'Right answer', points: 100, times: 1 }, quick: { reason: 'quick', label: 'Quick', points: 50, times: 1 }, travel: { reason: 'travel', label: 'Not even your generation', points: 50, times: 1 }, near: { reason: 'near', label: 'So close', points: 50, times: 1 }, author: { reason: 'author', label: 'You fooled the family', points: 100, times: 1 }, words: { reason: 'word', label: '6 words guessed', points: 300, times: 6 }, actor: { reason: 'actor', label: 'Great acting', points: 50, times: 1 } } as const
type Over = { kind?: string; data?: object; earned?: PhoneView['earned']; phase?: Partial<PhoneView['phase']>; team?: number | null; view?: Partial<PhoneView>; sent?: Record<string, unknown>; body?: () => ReactNode; secs?: number; paused?: boolean; host?: boolean; link?: string; join?: string }
const res = (mood: string, title: string, line: string | undefined, earned: Over['earned'], more: Over = {}): Over => ({ kind: 'demo.reveal', data: { lookUp: true, result: { mood, title, line } }, earned, body: () => <Result />, ...more })
const near = [[2, 'p9', 1300, 11], [3, 'p2', 1250, 10], [4, 'p0', 1200, 10], [5, 'p4', 1200, 9], [6, 'p11', 1050, 8]].map(([place, id, total, right]) => ({ place, id, total, right }))
const PANEL: HostPanel = { pin: '4821', plan: (['likely', 'clash', 'who', 'act', 'bluff', 'doodle'] as const).map((game, i) => ({ game, short: i === 3, skip: i === 4, done: i < 1, lock: false })), eta: Date.now() + 2 * 3600e3, finishBy: Date.now() + 2.5 * 3600e3, undoUntil: null, canSkip: true, midnightOff: false, midnight: false, midnightAt: new Date().setHours(24, 0, 0, 0), tvDelay: 0, practiceOn: true, crew: PEOPLE.map((p, i) => ({ id: p.id, name: p.name, team: p.team, state: i % 7 === 3 ? 'asleep' as const : i % 11 === 5 ? 'gone' as const : 'here' as const, away: i === 16, host: i === 0, bot: false })) }

const S: Record<string, Over> = {
  ask: { secs: 20, body: () => <Ask q="Before phones had contacts, how did teta remember everyone's number?"><Choices options={FOUR} onPick={() => {}} /></Ask> },
  picked: { secs: 20, sent: { a: 'a' }, body: () => <Ask q="Before phones had contacts, how did teta remember everyone's number?"><Choices options={FOUR} mine="a" onPick={() => {}} /></Ask> },
  shown: { secs: 20, body: () => <Ask q="Before phones had contacts, how did teta remember everyone's number?"><Choices options={FOUR} mine="b" right="a" onPick={() => {}} /></Ask> },
  seven: { secs: 25, body: () => <Ask q="In 1932 an Australian army lost a war against..." hint="One of these is true. The rest are lies."><Choices options={SEVEN} off={['d']} offNote="Your team's lie" onPick={() => {}} /></Ask> },
  two: { secs: 9, body: () => <Ask q="Is a tomato a fruit?"><Choices options={[{ id: 'y', label: 'Yes' }, { id: 'n', label: 'No' }]} onPick={() => {}} /></Ask> },
  people: { secs: 25, body: () => <Ask q="Who is most likely to fall asleep before midnight?"><PersonPicker people={PEOPLE} verb={n => `Vote for ${n}`} onPick={() => {}} /></Ask> },
  field: { secs: 45, body: () => <Ask q="The world's largest snowman was built in 2008. She was called..." hint="Write a lie your family will believe."><Field name="lie" max={30} placeholder="Your lie" onChange={() => {}} /><div style={{ height: 12 }} /><Btn kind="main">Send my lie</Btn></Ask> },
  locked: { secs: 20, body: () => <Locked title="Your lie is in!"><p>Now look innocent.</p></Locked> },
  look: { data: { lookUp: true }, body: () => <LookUp /> },
  waiting: { body: () => <Waiting who={PEOPLE[1]} text="Teta Salma is thinking" sub="No help, please." /> },
  sheet: { body: () => <Sheet title="Swap the actor" onClose={() => {}}><div style={{ display: 'grid', gap: 12 }}><Btn kind="main">Choose Tala instead</Btn><Btn kind="soft">Keep Sami</Btn></div></Sheet> },
  right: res('right', 'You got it!', undefined, [E.right, E.quick]),
  right3: res('right', 'You got it!', 'A little notebook by the phone', [E.right, E.quick, E.travel]),
  close: res('close', 'So close', 'The family picked Ammo Ziad.', [E.near]),
  wrong: res('wrong', 'Not this time', 'It was: a little notebook by the phone', []),
  slow: res('wrong', 'Too slow!', 'It was: she called the neighbour', []),
  fooled: res('fooled', 'You fell for it!', "That lie was Sami's.", []),
  star: res('star', 'You fooled the family!', '14 of 22 people got it wrong.', [E.author]),
  crowned: res('star', "It's you!", '9 people voted for you.', []),
  watch: res('watch', 'Look up!', 'Your own round. Enjoy it.', null),
  practice: res('right', 'You got it!', undefined, [E.right, E.quick], { phase: { practice: true } }),
  words: res('right', 'What a team!', 'Six words in 60 seconds.', [E.words, E.actor]),
  secret: res('right', 'You got it!', undefined, [E.right], { view: { sealed: true, total: null, place: null } }),
  welcome: { kind: 'welcome', team: 0 }, team0: { kind: 'teams', team: 0 }, team2: { kind: 'teams', team: 2, phase: { startsAt: -14000 } }, team3: { kind: 'teams', team: 3, phase: { startsAt: -20000 } },
  seats: { kind: 'seats' }, title: { kind: 'title', data: { info: GAME_INFO.clash } }, tutorial: { kind: 'tutorial', data: { game: 'likely', info: GAME_INFO.likely }, secs: 40 }, ready: { kind: 'ready' },
  won: { kind: 'winners', data: { lookUp: true, game: 'likely', info: GAME_INFO.likely, result: { topPlayers: ['p0'], topTeams: [0] }, gain: 450 }, phase: { startsAt: -3000 } },
  winners: { kind: 'winners', data: { lookUp: true, game: 'clash', info: GAME_INFO.clash, result: { topPlayers: ['p1', 'p2', 'p3', 'p5'], topTeams: [1] }, gain: 250 }, phase: { startsAt: -3000 } },
  board: { kind: 'board', data: { lookUp: true, near, mine: { ...near[2], before: 7, gain: 450 }, ahead: { id: 'p2', gap: 50 }, tied: 0, next: GAME_INFO.who }, phase: { startsAt: -3600 } },
  break: { kind: 'break', data: { until: Date.now() + 9e5, next: GAME_INFO.act } }, after: { kind: 'after' }, paused: { kind: 'welcome', paused: true }, lost: { data: { lookUp: true }, body: () => <LookUp />, link: 'lost' },
  midnight: { view: { midnight: { mode: 'auto', since: 0 }, midnightAt: Date.now() + 9500 } },
  lobby: { kind: 'lobby', team: null }, ready1: { kind: 'lobby', team: null, view: { ready: 1 } as never }, ready2: { kind: 'lobby', team: null, host: true, view: { ready: 1 } as never }, secrets: { kind: 'lobby', team: null, view: { ready: 2 } as never },
  hostgames: { host: true, body: () => <HostSheet onClose={() => {}} tab="games" /> }, hostpeople: { host: true, body: () => <HostSheet onClose={() => {}} tab="people" /> }, join: { join: '' }, name: { join: 'SNOW' }, back: { join: 'LATE' }, selfie: { team: null, body: () => <Selfie onDone={() => {}} onSkip={() => {}} /> }, animal: { team: null, body: () => <AnimalPicker onDone={() => {}} /> },
  few: { kind: 'lobby', team: null, host: true, view: { ready: 1, host: { ...PANEL, crew: PANEL.crew.slice(0, 2) } } as never },
  hostlate: { host: true, view: { host: { ...PANEL, midnightAt: PANEL.eta - 60_000, plan: PANEL.plan.map(p => ({ ...p, short: true })) } } as never, body: () => <HostSheet onClose={() => {}} /> },
  host: { host: true, body: () => <HostSheet onClose={() => {}} /> }, hostwait: { kind: 'seats', host: true },
}

function Screen({ o, freeze }: { o: Over; freeze: number | null }) {
  const [ok, go] = useState(false)
  useEffect(() => go(true), [])
  const client = useMemo(() => {
    const ready = (o.view as { ready?: number } | undefined)?.ready
    if (ready) localStorage.setItem('show-animal', 'p0'); else localStorage.removeItem('show-animal')
    const now = Date.now(), kind = o.kind ?? 'demo.play', shift = o.phase?.startsAt ?? 0, startsAt = now + shift
    const me = PEOPLE[0]!, team = o.team === undefined ? 4 : o.team
    const stop = freeze !== null
    const view = {
      who: 'phone', code: 'SNOW', level: 4, data: o.data ?? {}, people: PEOPLE.map(p => (p.id === 'p0' ? { ...p, team } : p)), teams: TEAMS,
      phase: { id: `1-${kind}`, n: 1, kind, startsAt, opensAt: startsAt, endsAt: o.secs ? startsAt + o.secs * 1000 : ['seats', 'break', 'lobby', 'after'].includes(kind) ? null : now + 1e6, closesAt: null, accepting: !!o.secs, punch: 400, say: [], pausedAt: o.paused ? now : null, pauseWhy: o.paused ? 'host' : null, resumeAt: null, allIn: false, slow: false, practice: false, ...o.phase, ...(o.phase?.startsAt !== undefined ? { startsAt } : {}) },
      me: { ...me, team, host: !!o.host, secrets: ready === 1 ? [{ q: '9', a: 'x' }] : [] }, tvDelay: 0, midnight: null, midnightAt: now + 1e7, mine: {}, earned: o.earned === undefined ? null : o.earned, total: 1250, right: 10, place: 4, sealed: false, away: false, rehearsal: false, host: o.host ? PANEL : null, ...o.view,
    } as unknown as PhoneView
    let snap = { view, live: {}, link: o.link ?? 'ok', sent: o.sent ?? {}, error: null }
    const subs = new Set<() => void>()
    return {
      kind: 'phone', pass: '', get: () => snap, subscribe: (f: () => void) => { subs.add(f); return () => subs.delete(f) }, now: () => (stop ? startsAt + (view.phase.punch + 300) + freeze! : Date.now()), touch() {}, react: () => true,
      send: async (key: string, value: unknown) => { snap = { ...snap, sent: { ...snap.sent, [key]: value } }; subs.forEach(f => f()); return { result: 'ok' } }, host: async () => ({}), check: async () => {},
      op: async (op: string) => (op === 'secrets' ? { questions: [{ id: '1', ask: 'What food would you eat in secret if nobody was looking?', example: 'Labneh with a spoon, from the tub' }, { id: '2', ask: 'x', example: 'y' }] } : {}),
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!ok) return null
  if (o.join !== undefined) return <Join onIn={() => {}} />
  const B = o.body
  // a demo body stands in for a game's own screen
  return <Ctx.Provider value={client as never}><Stage demo={B && <B />} /></Ctx.Provider>
}

/** Answers the join form's questions, so it can be photographed without a show. */
function pretend(code: string) {
  const real = window.fetch
  window.fetch = async (u, i) => String(u).includes('/api/r') ? Response.json({ code, started: code === 'LATE', lost: code === 'LATE' ? PEOPLE.slice(0, 14) : [] }) : real(u, i)
  history.replaceState(null, '', `?s=join&c=${code}`)
}

export function Demo() {
  const [q, setQ] = useState<URLSearchParams | null>(null)
  useEffect(() => { const p = new URLSearchParams(location.search), o = S[p.get('s') ?? '']; if (o?.join) pretend(o.join); setQ(p) }, [])
  if (!q) return null
  const one = q.get('s')
  if (one) return S[one] ? <Screen o={S[one]} freeze={q.has('freeze') ? Number(q.get('freeze')) : null} /> : <p>No screen called {one}</p>
  return <main style={{ display: 'flex', flexWrap: 'wrap', gap: 16, padding: 16, background: '#0a1028' }}>{Object.keys(S).map(k => <figure key={k}><figcaption>{k}</figcaption><iframe src={`?s=${k}`} width={360} height={600} style={{ border: 0, borderRadius: 24 }} title={k} loading="lazy" /></figure>)}</main>
}
