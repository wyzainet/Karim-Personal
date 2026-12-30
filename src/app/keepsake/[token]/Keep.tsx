'use client'
import { useMemo, type ReactNode } from 'react'
import type { Keepsake } from '@/server/keepsake'
import { GAME_INFO } from '@/engine/info'
import type { PublicPlayer } from '@/engine/types'
import { Face } from '@/ui/kit/Face'
import { trophy } from '@/ui/tv/finale/trophies'
import { Capsule } from './Capsule'
import { Gallery, Sketch } from './Gallery'
import s from './keep.module.css'

const num = (n: number) => n.toLocaleString('en')
const list = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '')
/** The evening belongs to Beirut, wherever the page is opened. */
const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Beirut' })

const Part = ({ title, line, children, wide }: { title: string; line?: string; children: ReactNode; wide?: boolean }) => <section className={s.part} data-wide={wide || undefined}><h2>{title}</h2>{line && <p className={s.lead}>{line}</p>}{children}</section>

export function Keep({ k }: { k: Keepsake }) {
  const by = useMemo(() => new Map(k.people.map(p => [p.id, p])), [k.people]), who = (ids: string[]) => ids.map(i => by.get(i)).filter((p): p is PublicPlayer => !!p), names = (ids: string[]) => list(who(ids).map(p => p.name))
  const [group, ...more] = k.photos, clash = k.games.find(g => g.extra)
  return (
    <main className={s.page}>
      <header className={s.hero}>
        <div className={s.sign}><i /><i /><p>{day(k.date)}</p><h1>The Countdown Show</h1><p>{k.people.length} {k.people.length === 1 ? 'person' : 'people'}, {k.games.length} {k.games.length === 1 ? 'game' : 'games'}, one very long night</p></div>
      </header>

      {k.podium.length > 0 && <Part title={k.podium[0]!.ids.length > 1 ? 'The winners' : `${names(k.podium[0]!.ids)} won the night`}><Podium k={k} who={who} /></Part>}
      {group && <Part title="All of us" wide><figure className={s.photo}><img src={`/api/media/${group}`} alt="The family photo" /></figure>{more.length > 0 && <div className={s.photos}>{more.map(id => <figure key={id} className={s.photo}><img src={`/api/media/${id}`} alt="Another family photo" loading="lazy" /></figure>)}</div>}</Part>}
      {k.awards.length > 0 && (
        <Part title="The Family Awards" line="Every one of them was earned that night." wide>
          <div className={s.awards}>{k.awards.map(a => (
            <article key={a.award} className={s.award}>
              <img className={s.cup} src={trophy(a.award)} alt="" width={640} height={860} loading="lazy" />
              <div><h3>{a.title}</h3><p className={s.person}>{who([a.id]).map(p => <Face key={p.id} p={p} size={48} teams={k.teams as never} />)}<b>{names([a.id])}</b></p><p>{a.why}</p>{a.quote && <p className={s.quote}>{a.quote}</p>}</div>
              {a.art && <Sketch d={{ id: a.art, by: a.id, text: a.quote ?? 'A drawing' }} />}
            </article>
          ))}</div>
          {k.titles.length > 0 && <><h3 className={s.also}>And nobody went home without a title</h3><ul className={s.titles}>{k.titles.map(t => who([t.id]).map(p => <li key={t.id}><Face p={p} size={56} teams={k.teams as never} /><div><b>{p.name}</b><span>{t.title}</span><small>{t.why}</small>{t.quote && <q>{t.quote}</q>}</div></li>))}</ul></>}
        </Part>
      )}
      {k.games.length > 0 && (
        <Part title="Who won what">
          <ol className={s.games}>{k.games.map(g => <li key={g.game}><img src="/snow/mug_gold.webp" alt="" width={520} height={537} loading="lazy" /><div><b>{GAME_INFO[g.game].title}</b><span>{g.game === 'act' ? list(g.teams.map(i => k.teams[i]?.name ?? '').filter(Boolean)) || 'Nobody' : names(g.players) || 'Nobody'}</span></div></li>)}</ol>
          {k.best && <p className={s.team}>Team of the Night: <b style={{ ['--c' as string]: k.teams[k.best.teams[0]!]?.color }}>{list(k.best.teams.map(i => k.teams[i]?.name ?? ''))}</b> with {k.best.n} marshmallows</p>}
          {clash?.extra && <p className={s.team}>{clash.extra.title}: <b>{clash.extra.text}</b></p>}
        </Part>
      )}
      {k.lies.length > 0 && <Part title="The best lies" line="All of these were written by people we trust."><ul className={s.lies}>{k.lies.map((l, i) => <li key={i}><p>{l.before}<mark>{l.lie}</mark>{l.after}</p><small>{l.n} {l.n === 1 ? 'person' : 'people'} believed {names(l.by)}</small></li>)}</ul></Part>}
      {k.secrets.length > 0 && <Part title="Secrets that fooled us"><ul className={s.lies}>{k.secrets.map((x, i) => <li key={i}>{x.ask && <p className={s.ask}>{x.ask}</p>}<p><mark>{x.text}</mark></p><small>It was {names([x.by])}. {x.n} {x.n === 1 ? 'person' : 'people'} guessed somebody else.</small></li>)}</ul></Part>}
      {k.drawings.length > 0 && <Part title="The gallery" line="No artists were harmed." wide><Gallery list={k.drawings} name={id => by.get(id)?.name ?? ''} /></Part>}
      <Capsule capsule={k.capsule} name={id => by.get(id)?.name ?? ''} />
      <footer className={s.foot}><p>Only people who have this link can open this page. Keep it somewhere safe.</p></footer>
    </main>
  )
}

function Podium({ k, who }: { k: Keepsake; who: (ids: string[]) => PublicPlayer[] }) {
  const order = [2, 1, 3].map(n => k.podium.find(p => p.place === n)).filter(p => !!p)
  return (
    <div className={s.podium}>{order.map(r => { const l = who(r!.ids), first = r!.place === 1; return (
      <div key={r!.place} data-place={r!.place}>
        <div className={s.faces} data-many={l.length > 2 || undefined}>{l.slice(0, 8).map(p => <span key={p.id}><Face p={p} size={first ? 150 : 116} teams={k.teams as never} crowned={first} hat="cream" mood="love" big /></span>)}</div>
        <img src={`/snow/pod${r!.place}.webp`} alt={`Place ${r!.place}`} width={620} height={654} />
        <p className={s.plate}><b>{list(l.map(p => p.name))}</b><span>{num(r!.total)}</span></p>
      </div>) })}</div>
  )
}
