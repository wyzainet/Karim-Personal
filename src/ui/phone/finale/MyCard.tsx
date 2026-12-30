'use client'
import { useEffect, useRef, useState } from 'react'
import type { Card } from '@/engine/finale'
import { Btn, Face } from '../../kit'
import { useClient, usePhone } from '../../live/useShow'
import { trophy } from '../../tv/finale/trophies'
import { useNote } from '../parts'
import { useLocalSelfie } from '../Selfie'
import { hatOf, num, ordinal } from '../wool'
import { GroupCamera } from './GroupCamera'
import { cardPicture } from './picture'
import f from './finale.module.css'
import s from '../phone.module.css'

/** The address of tonight's keepsake page, as soon as the server gives it. */
function useKeepsake(): string | null {
  const c = useClient(), [path, set] = useState<string | null>(null)
  useEffect(() => {
    let off = false, t: ReturnType<typeof setTimeout>
    const ask = () => void c.op('keepsake', {}).then((r: { path?: string | null }) => { if (off) return; if (r.path) set(r.path); else t = setTimeout(ask, 5000) }).catch(() => { if (!off) t = setTimeout(ask, 5000) })
    ask()
    return () => { off = true; clearTimeout(t) }
  }, [c])
  return path
}

/** Everybody's own card: a title earned tonight, and how it went. It can be kept as a picture. */
export function MyCard({ card, photo, bye }: { card: Card; photo: string | null; bye?: boolean }) {
  const { view } = usePhone(), { me, teams, host } = view!, local = useLocalSelfie(), keep = useKeepsake()
  const box = useRef<HTMLDivElement>(null), [busy, setBusy] = useState(false), [pic, setPic] = useState<{ url: string; file: File } | null>(null), [note, say] = useNote()
  const team = me.team === null ? undefined : teams[me.team]
  useEffect(() => () => { if (pic) URL.revokeObjectURL(pic.url) }, [pic])
  const save = async () => {
    setBusy(true)
    try {
      const blob = await cardPicture({ card, me, team, hat: hatOf(me.look), face: local ?? (me.photo ? `/api/media/${me.photo}-l` : null), critter: box.current?.querySelector('svg') ?? null })
      setPic({ url: URL.createObjectURL(blob), file: new File([blob], 'my-countdown-card.jpg', { type: 'image/jpeg' }) })
    } catch { say('That did not work. Take a screenshot instead.') }
    setBusy(false)
  }
  return (
    <>
      <div className={s.center} style={{ gap: 10 }}>
        <div className={f.card} ref={box}>
          <div className={f.top}>
            <div className={f.me}><Face p={me} size={92} teams={teams} hat={hatOf(me.look)} mood="love" local={local} /></div>
            <img src={trophy(card.award, true)} alt="" width={96} height={129} />
          </div>
          <p className={f.earned}>{card.onTv ? 'Winner of the award' : `${me.name}, tonight you are`}</p>
          <h1 className={f.title}>{card.title}</h1>
          <p className={f.why}>{card.why}{card.quote && <em>{card.quote}</em>}</p>
          <dl className={f.facts}>
            <div><dt>{card.place === 1 ? 'Winner' : 'Place'}</dt><dd>{ordinal(card.place)}</dd></div>
            <div><dt>Points</dt><dd>{num(card.total)}</dd></div>
            <div><dt>Right answers</dt><dd>{card.right}</dd></div>
          </dl>
          {(card.best || team) && <p className={f.best}>{card.best && <>Best game: {card.best}</>}{card.best && team && <br />}{team && <>{team.name}</>}</p>}
        </div>
      </div>
      <div className={f.foot}>
        {host && <GroupCamera photo={photo} wide={!bye} />}
        <div className={s.row}>
          <Btn kind={host && !bye ? 'soft' : 'main'} disabled={busy} onClick={() => void save()}>{busy ? 'Painting…' : 'Save my card'}</Btn>
          {keep && <a className={f.link} href={keep} target="_blank" rel="noreferrer">Tonight's page</a>}
        </div>
      </div>
      {pic && <Saved pic={pic} onClose={() => setPic(null)} />}
      {note}
    </>
  )
}

/** The finished picture. Sharing opens the phone's own menu, which has "save" in it; holding a finger on the picture works everywhere. */
function Saved({ pic, onClose }: { pic: { url: string; file: File }; onClose: () => void }) {
  const can = typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [pic.file] })
  const share = async () => { try { await navigator.share({ files: [pic.file] }) } catch { /* they closed the menu */ } }
  return (
    <div className={f.saved} role="dialog" aria-modal="true" aria-label="Your card">
      <img src={pic.url} alt="Your card as a picture" />
      <p>{can ? 'Save it or send it to somebody.' : 'Hold your finger on the picture to save it.'}</p>
      <div className={s.row}>
        {can ? <Btn kind="main" onClick={() => void share()}>Save or send</Btn> : <a className={f.link} href={pic.url} download={pic.file.name}>Download</a>}
        <Btn kind="soft" onClick={onClose}>Back</Btn>
      </div>
    </div>
  )
}
