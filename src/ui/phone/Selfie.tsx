'use client'
import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../live/client'
import { useClient, usePhone } from '../live/useShow'
import { Btn, Face } from '../kit'
import { Critter } from '../critter/Critter'
import { ANIMALS, HATS, TINTS, type Look } from '../critter/looks'
import { HAT_TINTS, hatOf, pic as art } from './wool'
import s from './phone.module.css'
import f from './frames.module.css'
import { sturdy } from '../live/sturdy'

// ---------- a picture that hasn't reached the server yet ----------
interface Pending { small: string; large: string }
const PEND = 'show-selfie'
let mem: Pending | null = null
/** what everybody will see of me; stays here after the upload, so my own phone never has to fetch it back */
let mine: string | null = null
export const pending = {
  get(): Pending | null { if (mem) return mem; try { const t = localStorage.getItem(PEND); return t ? (mem = JSON.parse(t)) : null } catch { return null } },
  /** an animal after all */
  forget() { mine = null; pending.set(null) },
  set(p: Pending | null) { mem = p; if (p) mine = p.large; try { if (p) localStorage.setItem(PEND, JSON.stringify(p)); else localStorage.removeItem(PEND) } catch { /* full or private: memory is enough */ } listeners.forEach(f => f()) },
}
const listeners = new Set<() => void>()
/** The selfie as this phone took it, so it shows at once while it travels. */
export function useLocalSelfie(): string | null {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    const f = () => { const large = pending.get()?.large ?? mine; setSrc(large && `data:image/jpeg;base64,${large}`) }
    f(); listeners.add(f)
    return () => { listeners.delete(f) }
  }, [])
  return src
}
/** Sends a waiting selfie in the background and keeps trying. Playing never waits for it. */
export function useSelfieUpload() {
  const c = useClient()
  useEffect(() => {
    let stop = false, busy = false
    const go = async () => {
      if (busy) return
      busy = true
      for (let i = 0; !stop && pending.get(); i++) {
        const p = pending.get()!
        try {
          const r = await sturdy('/api/photo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pass: c.pass, ...p }), signal: AbortSignal.timeout(20_000) })
          if (r.ok) { if (pending.get() === p || pending.get()?.small === p.small) pending.set(null); void c.check(); void c.op('hello', {}).catch(() => {}); break }
          // only the show itself can turn a photo down; a page from the network in between can't
          if (r.status >= 400 && r.status < 500 && r.headers.get('content-type')?.includes('json')) { pending.set(null); break }
        } catch (e) { if (e instanceof ApiError) break }
        await new Promise(r => setTimeout(r, Math.min(15_000, 1000 * 2 ** i)))
      }
      busy = false
    }
    void go(); listeners.add(go)
    return () => { stop = true; listeners.delete(go) }
  }, [c])
}

// ---------- taking it ----------
async function decode(file: File): Promise<{ img: CanvasImageSource; w: number; h: number; done: () => void }> {
  try {
    const b = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return { img: b, w: b.width, h: b.height, done: () => b.close() }
  } catch {
    // older browsers: let an <img> do it; it applies the camera's rotation by itself
    const url = URL.createObjectURL(file)
    const el = new Image()
    el.src = url
    await el.decode()
    return { img: el, w: el.naturalWidth, h: el.naturalHeight, done: () => URL.revokeObjectURL(url) }
  }
}

/** Uses the phone's own camera app, so there is no permission to get wrong. The picture is shrunk here and never sent full size. */
export function Selfie({ onDone, onSkip }: { onDone: () => void; onSkip?: () => void }) {
  const { view } = usePhone()
  const c = useClient()
  const input = useRef<HTMLInputElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [pic, setPic] = useState<Awaited<ReturnType<typeof decode>> | null>(null)
  const [state, setState] = useState<'ask' | 'opening' | 'fit' | 'bad'>('ask')
  const [look, setLook] = useState<Look>(view!.me.look)
  const pos = useRef({ x: 0.5, y: 0.42, z: 1 })
  // fingers on the picture: one moves it, two make it bigger or smaller
  const fingers = useRef(new Map<number, { x: number; y: number }>())

  const draw = (cv: HTMLCanvasElement, size: number) => {
    if (!pic) return
    cv.width = cv.height = size
    const g = cv.getContext('2d')!
    const side = Math.min(pic.w, pic.h) / pos.current.z
    const x = Math.min(pic.w - side, Math.max(0, pos.current.x * pic.w - side / 2)), y = Math.min(pic.h - side, Math.max(0, pos.current.y * pic.h - side / 2))
    pos.current.x = (x + side / 2) / pic.w; pos.current.y = (y + side / 2) / pic.h
    g.imageSmoothingQuality = 'high'
    g.drawImage(pic.img, x, y, side, side, 0, 0, size, size)
  }
  useEffect(() => { if (pic && canvas.current) draw(canvas.current, 480) }, [pic, state]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => pic?.done(), [pic])

  const take = async (f: File | undefined) => {
    if (!f) return
    setState('opening')
    try { pos.current = { x: 0.5, y: 0.42, z: 1.12 }; setPic(await decode(f)); setState('fit') } catch { setState('bad') }
  }
  const keep = () => {
    const mk = (size: number, q: number) => { const cv = document.createElement('canvas'); draw(cv, size); return cv.toDataURL('image/jpeg', q).split(',')[1]! }
    pending.set({ small: mk(128, 0.78), large: mk(480, 0.8) })
    void c.op('profile', { look }).catch(() => {})
    onDone()
  }

  const file = <input ref={input} type="file" accept="image/*" capture="user" hidden onChange={e => { void take(e.target.files?.[0]); e.target.value = '' }} />
  const zoom = (z: number) => { pos.current.z = Math.min(4, Math.max(1, z)); if (canvas.current) draw(canvas.current, 480) }
  const move = (e: React.PointerEvent) => {
    const old = fingers.current.get(e.pointerId)
    if (!old || !pic) return
    const now = { x: e.clientX, y: e.clientY }, other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1]
    fingers.current.set(e.pointerId, now)
    if (other) { zoom(pos.current.z * (Math.hypot(now.x - other.x, now.y - other.y) / Math.max(20, Math.hypot(old.x - other.x, old.y - other.y)))); return }
    const box = e.currentTarget.clientWidth, side = Math.min(pic.w, pic.h) / pos.current.z
    pos.current.x -= ((now.x - old.x) / box) * (side / pic.w); pos.current.y -= ((now.y - old.y) / box) * (side / pic.h)
    draw(canvas.current!, 480)
  }
  const up = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId) }
  if (state === 'fit') return (
    <>
      <div className={s.center}>
        <div className={f.fit}>
          <div className={s.shot} onPointerDown={e => { fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><canvas ref={canvas} /></div>
          <img className={f.ring} src={art('ring-cream')} alt="" draggable={false} /><img className={f.hat} src={art(`hat-${hatOf(look)}`)} alt="" draggable={false} />
        </div>
        <p className={s.small}>Drag your face into the ring.</p>
        <div className={s.row} style={{ width: '100%' }}><Btn kind="soft" onClick={() => zoom(pos.current.z / 1.2)}>Smaller</Btn><Btn kind="soft" onClick={() => zoom(pos.current.z * 1.2)}>Bigger</Btn><Btn kind="soft" onClick={() => input.current?.click()}>Retake</Btn></div>
        <HatPicker look={look} selfie onPick={setLook} />
      </div>
      <Btn kind="main" onClick={keep}>That's me</Btn>
      {file}
    </>
  )
  return (
    <>
      <div className={s.center}>
        <Face p={{ ...view!.me, look, photo: null }} size={150} ring="yellow" mood="love" />
        <div className={s.huge} style={{ fontSize: '2.6rem' }}>Smile, {view!.me.name}!</div>
        <p>Your picture goes up on the TV. Only tonight's guests see it.</p>
        {state === 'bad' && <div className={s.err}>That picture wouldn't open. Try taking it again.</div>}
      </div>
      <div className={s.stack} style={{ gap: 14 }}>
        <Btn kind="main" disabled={state === 'opening'} onClick={() => input.current?.click()}>{state === 'opening' ? 'Opening…' : 'Take a selfie'}</Btn>
        {onSkip && <Btn kind="soft" onClick={onSkip}>Be an animal instead</Btn>}
      </div>
      {file}
    </>
  )
}

/** A selfie wears a bobble hat: pick the wool. An animal wears a party hat: pick the hat, tap again for its colour. */
export function HatPicker({ look, onPick, selfie }: { look: Look; onPick: (l: Look) => void; selfie?: boolean }) {
  if (selfie) return (
    <div className={s.hats} role="group" aria-label="Your bobble hat">
      {HAT_TINTS.map(h => <button key={h.yarn} type="button" aria-label={`${h.yarn} hat`} aria-pressed={hatOf(look) === h.yarn} onClick={() => onPick({ ...look, tint: h.tint })}><i className={f.wool1} style={{ backgroundColor: h.hex }} /></button>)}
    </div>
  )
  return (
    <div style={{ width: '100%' }}>
      <div className={f.pick} role="group" aria-label="Party hats">
        {HATS.map((hat, i) => { const l = { ...look, hat, tint: hat === look.hat ? look.tint : TINTS[(i * 3) % 7]! }; return <button key={hat} type="button" aria-label={hat} aria-pressed={hat === look.hat} onClick={() => onPick(hat === look.hat ? { ...look, tint: TINTS[(TINTS.indexOf(look.tint) + 1) % TINTS.length]! } : l)}><Critter look={l} size={58} /></button> })}
      </div>
      <p className={`${f.tip}`}>Tap your hat again to change its colour.</p>
    </div>
  )
}

export function AnimalPicker({ onDone }: { onDone: () => void }) {
  const { view } = usePhone()
  const c = useClient()
  const [look, setLook] = useState<Look>(view!.me.look)
  const [size] = useState(() => Math.round(Math.min(140, Math.max(84, window.innerHeight * 0.15))))
  return (
    <>
      <div style={{ flex: 'none', display: 'grid', placeItems: 'center', gap: 6, paddingBottom: 10 }}><Face p={{ ...view!.me, photo: null, look }} size={size} ring="yellow" /><p>Pick an animal, then a hat.</p></div>
      <div className={`${s.scroll} ${s.stack} ${s.more}`} data-list style={{ flex: 1, minHeight: 0, justifyItems: 'center', alignContent: 'start' }}>
        <div className={f.pick} role="group" aria-label="Animals">{ANIMALS.map(animal => <button key={animal} type="button" aria-label={animal} aria-pressed={animal === look.animal} onClick={() => setLook({ ...look, animal })}><Critter look={{ ...look, animal }} bare size={58} /></button>)}</div>
        <p>And a hat</p>
        <HatPicker look={look} onPick={setLook} />
      </div>
      <div style={{ paddingTop: 12, flex: 'none' }}><Btn kind="main" onClick={() => { pending.forget(); void c.op('profile', { look, photo: null }).catch(() => {}); onDone() }}>That's me</Btn></div>
    </>
  )
}
