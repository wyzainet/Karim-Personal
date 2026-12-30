'use client'
import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../live/client'
import { useClient, usePhone } from '../live/useShow'
import { Btn, Face } from '../kit'
import { ANIMALS, HATS, TINTS, type Look } from '../critter/looks'
import s from './phone.module.css'

// ---------- a picture that hasn't reached the server yet ----------
interface Pending { small: string; large: string }
const PEND = 'show-selfie'
let mem: Pending | null = null
export const pending = {
  get(): Pending | null { if (mem) return mem; try { const t = localStorage.getItem(PEND); return t ? (mem = JSON.parse(t)) : null } catch { return null } },
  set(p: Pending | null) { mem = p; try { if (p) localStorage.setItem(PEND, JSON.stringify(p)); else localStorage.removeItem(PEND) } catch { /* full or private: memory is enough */ } listeners.forEach(f => f()) },
}
const listeners = new Set<() => void>()
/** The selfie still on this phone, so it shows at once while it travels. */
export function useLocalSelfie(): string | null {
  const [src, setSrc] = useState<string | null>(null)
  useEffect(() => {
    const f = () => { const p = pending.get(); setSrc(p ? `data:image/jpeg;base64,${p.large}` : null) }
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
          const r = await fetch('/api/photo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pass: c.pass, ...p }), signal: AbortSignal.timeout(20_000) })
          if (r.ok) { if (pending.get() === p || pending.get()?.small === p.small) pending.set(null); void c.check(); void c.op('hello', {}).catch(() => {}); break }
          if (r.status >= 400 && r.status < 500) { pending.set(null); break }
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
  const drag = useRef<{ x: number; y: number } | null>(null)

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
  if (state === 'fit') return (
    <div className={s.center}>
      <div className={s.shot} onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId) }}
        onPointerMove={e => {
          if (!drag.current || !pic) return
          const box = e.currentTarget.clientWidth, side = Math.min(pic.w, pic.h) / pos.current.z
          pos.current.x -= ((e.clientX - drag.current.x) / box) * (side / pic.w); pos.current.y -= ((e.clientY - drag.current.y) / box) * (side / pic.h)
          drag.current = { x: e.clientX, y: e.clientY }
          draw(canvas.current!, 480)
        }} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
        <canvas ref={canvas} />
      </div>
      <p className={s.small}>Drag to fit your face in the circle.</p>
      <div className={s.row} style={{ width: '100%' }}>
        <Btn kind="soft" onClick={() => { pos.current.z = pos.current.z > 1.9 ? 1 : pos.current.z + 0.3; draw(canvas.current!, 480) }}>Zoom</Btn>
        <Btn kind="soft" onClick={() => input.current?.click()}>Retake</Btn>
      </div>
      <HatPicker look={look} onPick={setLook} />
      <Btn kind="main" onClick={keep}>That's me</Btn>
      {file}
    </div>
  )
  return (
    <div className={s.center}>
      <Face p={{ ...view!.me, look }} size={150} />
      <div className={s.big}>Smile, {view!.me.name}!</div>
      <p className={s.small}>Your picture goes up on the TV, in a party hat. Only tonight's guests see it.</p>
      {state === 'bad' && <div className={s.err}>That picture wouldn't open. Try taking it again.</div>}
      <Btn kind="main" disabled={state === 'opening'} onClick={() => input.current?.click()}>{state === 'opening' ? 'Opening…' : 'Take a selfie'}</Btn>
      {onSkip && <Btn kind="soft" onClick={onSkip}>Be an animal instead</Btn>}
      {file}
    </div>
  )
}

export function HatPicker({ look, onPick }: { look: Look; onPick: (l: Look) => void }) {
  return (
    <div style={{ width: '100%' }}>
      <div className={s.hats} aria-label="Party hats">
        {HATS.map((hat, i) => { const l = { ...look, hat, tint: hat === look.hat ? look.tint : TINTS[(i * 3) % 7]! }; return <button key={hat} type="button" aria-label={hat} aria-pressed={hat === look.hat} onClick={() => onPick(hat === look.hat ? { ...look, tint: TINTS[(TINTS.indexOf(look.tint) + 1) % TINTS.length]! } : l)}><Face p={{ look: l, photo: null, name: '' }} size={50} /></button> })}
      </div>
      <p className={s.small} style={{ textAlign: 'center' }}>Tap your hat again to change its colour.</p>
    </div>
  )
}

export function AnimalPicker({ onDone }: { onDone: () => void }) {
  const { view } = usePhone()
  const c = useClient()
  const [look, setLook] = useState<Look>(view!.me.look)
  return (
    <div className={s.center} style={{ justifyContent: 'flex-start', gap: 10 }}>
      <Face p={{ ...view!.me, photo: null, look }} size={118} />
      <div className={s.hats} style={{ flexWrap: 'wrap', justifyContent: 'center', overflowY: 'auto', flex: '0 1 auto', minHeight: 90 }}>
        {ANIMALS.map(animal => <button key={animal} type="button" aria-label={animal} aria-pressed={animal === look.animal} onClick={() => setLook({ ...look, animal })}><Face p={{ look: { ...look, animal }, photo: null, name: '' }} size={44} /></button>)}
      </div>
      <HatPicker look={look} onPick={setLook} />
      <Btn kind="main" onClick={() => { void c.op('profile', { look }).catch(() => {}); onDone() }}>That's me</Btn>
    </div>
  )
}
