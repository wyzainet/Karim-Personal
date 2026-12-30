'use client'
import { useEffect, useState } from 'react'
import { useClient, useTv } from '../../live/useShow'
import { Backdrop, Board, Fit, Rope, Sprite } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Choir, Qr, useOrigin } from '../bits'
import { Confetti, music, useCues, useStart } from '../parts'
import s from './finale.module.css'

/** Any photo in a wooden frame, as large as fits in w x h, whatever its shape and without cutting anybody off. */
export function Framed({ id, w, h, alt }: { id: string; w: number; h: number; alt: string }) {
  const [r, set] = useState(4 / 3), high = Math.min(h - 130, (w - 100) / r), wide = high * r
  return <Board kind="panel" w={wide + 100} h={high + 130} fit={false} pad={0} className={s.framed}><img src={`/api/media/${id}`} alt={alt} style={{ width: wide, height: high }} onLoad={e => set(Math.max(0.6, Math.min(2.2, e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)))} /></Board>
}

/** Everyone has their card in their hand, and the host's phone takes the family photo. */
export function GroupPhoto() {
  const { view } = useTv(), at = useStart(), c = useClient(), d = view!.data as { photo: string | null; held: boolean }
  const [got, set] = useState(false)
  useCues([[0, () => { music('awards'); sound.fx('whoosh') }], [500, () => sound.fx('slam', { gain: 0.6 })], [2600, () => sound.fx('stamp')]])
  useEffect(() => {
    if (!d.photo) return
    const i = new Image(), show = () => { set(true); if (c.now() - view!.phase.startsAt > 1500) { sound.fx('camera'); sound.fx('cheer', { at: 500 }); sound.fx('zaghrouta', { at: 900 }) } }
    i.onload = show; i.src = `/api/media/${d.photo}`
  }, [d.photo]) // eslint-disable-line react-hooks/exhaustive-deps
  if (d.photo && got) return (
    <>
      <Backdrop n="square" dim={0.35} />
      <div key={d.photo} className={`${snow.slam} ${s.hung}`}><Framed id={d.photo} w={1560} h={880} alt="The family photo" /></div>
      <Board kind="plank" className={snow.up} style={{ ['--d' as string]: '900ms' }} x={510} y={936} w={900} h={118} font="display" size={62} lines={1}>{new Date(c.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</Board>
      <Confetti rain n={90} /><i className={s.blink} />
    </>
  )
  return (
    <>
      <Backdrop n="square" dim={0.12} />
      <div className={snow.swing} style={{ ...at(150), position: 'absolute', left: 330, top: 0, width: 1260, height: 460, transformOrigin: '50% -160px' }}>
        <Rope x={170} y2={90} /><Rope x={1090} y2={90} />
        <Board kind="panel" x={0} y={60} w={1260} h={380} fit={false}><div className={s.head}><Fit max={134} w={1140} h={146} lines={1} className={s.title}>{d.held ? 'Nobody move!' : 'Family photo!'}</Fit><Fit max={54} w={1120} h={124}>{d.held ? 'Big smiles. Bigger than that.' : 'Everybody squeeze together and say “kibbeh”'}</Fit></div></Board>
      </div>
      <Choir people={view!.people} from={400} />
      <Board kind="plank" className={snow.up} style={{ ...at(2500), zIndex: 20 }} x={490} y={934} w={1060} h={130} size={54} lines={1}>Your own card is waiting on your phone</Board>
      <div className={snow.slideL} style={{ ...at(1500), position: 'absolute', left: 6, top: 826, zIndex: 20 }}><Sprite n="goat" w={256} flip /></div>
    </>
  )
}

/** The way to the keepsake page, for the goodbye screen. About 500 x 560. As large as it can be, because people scan it from the sofa. */
export function KeepsakeQr({ x, y, from = 1500 }: { x?: number; y?: number; from?: number }) {
  const c = useClient(), at = useStart(), origin = useOrigin(), [path, set] = useState<string | null>(null)
  useEffect(() => {
    let off = false, t: ReturnType<typeof setTimeout>
    const ask = () => void c.op('keepsake', {}).then(r => { if (off) return; const p = (r as { path?: string | null }).path; if (p) set(p); else t = setTimeout(ask, 4000) }).catch(() => { if (!off) t = setTimeout(ask, 4000) })
    ask()
    return () => { off = true; clearTimeout(t) }
  }, [c])
  if (!origin || !path) return null
  return <div className={snow.drop} style={{ ...at(from), position: 'absolute', left: x, top: y }}><Board kind="panel" w={500} h={590} pad={24} fit={false}><div className={s.keep}><Qr url={origin + path} size={384} /><Fit max={42} w={390} h={54} lines={1}>Keep tonight for ever</Fit></div></Board></div>
}
