'use client'
import { useEffect, useRef, useState } from 'react'
import { Btn } from '../../kit'
import { useClient } from '../../live/useShow'
import f from './finale.module.css'
import s from '../phone.module.css'

/** Shrinks the family photo on the phone: at most 1600 px on the long side and about half a megabyte. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    // an <img> turns the picture the way the camera was held, on every phone
    const img = new Image(); img.src = url; await img.decode()
    const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k)
    const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height)
    let out = ''
    for (const q of [0.84, 0.72, 0.58, 0.42]) { out = c.toDataURL('image/jpeg', q); if (out.length < 900_000) break }
    return out
  } finally { URL.revokeObjectURL(url) }
}

/** The host takes the family photo with the phone's own camera. While it is open the TV waits. */
export function GroupCamera({ photo, wide }: { photo: string | null; wide?: boolean }) {
  const c = useClient(), input = useRef<HTMLInputElement>(null)
  const [shot, setShot] = useState<string | null>(null), [state, set] = useState<'idle' | 'opening' | 'sending' | 'bad'>('idle'), [err, setErr] = useState('')
  const open = () => { void c.send('hold', true).catch(() => {}); input.current?.click() }
  const take = async (file: File | undefined) => {
    if (!file) return
    set('opening')
    try { setShot(await shrink(file)); set('idle') } catch { set('bad'); setErr('That picture could not be opened. Take another one.') }
  }
  const send = async () => {
    set('sending')
    for (let i = 0; i < 3; i++) {
      try { await c.op('group', { large: shot!.split(',')[1] }, 30_000); setShot(null); set('idle'); return } catch (e) { setErr((e as Error).message || 'No connection.') }
      await new Promise(r => setTimeout(r, 1200))
    }
    set('bad')
  }
  useEffect(() => { if (shot) setErr('') }, [shot])
  const file = <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={e => { void take(e.target.files?.[0]); e.target.value = '' }} />
  if (shot) return (
    <div className={f.saved} role="dialog" aria-modal="true" aria-label="The family photo">
      <img src={shot} alt="The family photo" />
      {err && state === 'bad' ? <p className={s.err}>{err}</p> : <p>Everybody in it? Eyes open?</p>}
      <Btn kind="main" disabled={state === 'sending'} onClick={() => void send()}>{state === 'sending' ? 'Sending…' : 'Show it on the TV'}</Btn>
      <Btn kind="soft" disabled={state === 'sending'} onClick={open}>Take it again</Btn>
      {file}
    </div>
  )
  return <>{err && state === 'bad' && <p className={s.err}>{err}</p>}<Btn kind={wide && !photo ? 'main' : 'soft'} disabled={state === 'opening'} onClick={open}>{state === 'opening' ? 'One moment…' : photo ? 'Take another family photo' : 'Take the family photo'}</Btn>{file}</>
}
