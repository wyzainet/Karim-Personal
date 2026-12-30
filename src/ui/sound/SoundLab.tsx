'use client'
import { useEffect, useReducer, useState, type CSSProperties, type ReactNode } from 'react'
import { FX_MS, sound, tone, type Fx, type Track, type Volumes } from './index'
import { SR, mix, voice, buf, curve } from './dsp'

const TRACKS: [Track, string][] = [
  ['lobby', 'People arrive'], ['think', 'Under questions'], ['clash', 'Generation Clash'], ['sneaky', 'Bluff'], ['dance', 'Walk on stage'],
  ['doodle', 'Drawing'], ['break', 'Food break'], ['finale', 'Awards and podium'], ['final10', 'Last ten seconds'], ['party', 'After midnight'],
]
const FX = Object.keys(FX_MS) as Fx[]
const grid: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }
const button = (on = false): CSSProperties => ({ minHeight: 56, border: 0, borderRadius: 14, padding: '10px 12px', textAlign: 'left', cursor: 'pointer', fontWeight: 700, background: on ? 'var(--bulb)' : 'var(--dusk)', color: on ? 'var(--ink)' : 'var(--paper)' })

/** A pretend host ("bla bla bla"), so the dip under the voice can be heard before the real lines are recorded. */
function pretendHost() {
  const y = buf(4.2)
  for (let k = 0, t = 0; t < 3.9; k++) {
    const len = 0.13 + ((k * 37) % 10) / 90, f = 175 + ((k * 53) % 60)
    mix(y, voice({ sec: len, seed: k + 1, breath: 0.05, pitch: curve([[0, f * 1.1], [len, f * 0.92]]), amp: curve([[0, 0], [0.03, 1], [len * 0.7, 0.8], [len, 0]]), mouth: () => [[700, 1200, 2600], [430, 2000, 2700], [500, 950, 2500]][k % 3] as [number, number, number] }), t, 0.3)
    t += len + (k % 7 === 6 ? 0.28 : 0.03)
  }
  const wav = new DataView(new ArrayBuffer(44 + y.length * 2)), text = (at: number, s: string) => [...s].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)))
  text(0, 'RIFF'); wav.setUint32(4, 36 + y.length * 2, true); text(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true)
  wav.setUint32(24, SR, true); wav.setUint32(28, SR * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); text(36, 'data'); wav.setUint32(40, y.length * 2, true)
  y.forEach((v, i) => wav.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true))
  return URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }))
}
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section style={{ display: 'grid', gap: 12 }}><h2 style={{ fontFamily: 'var(--display)', fontWeight: 400, fontSize: 26 }}>{title}</h2>{children}</section>

export function SoundLab() {
  const [, redraw] = useReducer((x: number) => x + 1, 0)
  const [ready, setReady] = useState(false)
  const [host, setHost] = useState('')
  useEffect(() => {
    sound.warm()
    setReady(true)
    setHost(pretendHost())
    // the measuring scripts drive the page through this
    void import('./lab').then((lab) => { Object.assign(window, { lab: { ...lab, sound } }) })
    return sound.onChange(redraw)
  }, [])
  if (!ready) return null
  const v = sound.volumes, play = (f: () => void) => () => { void sound.unlock().then(f) }
  const slider = (k: 'music' | 'fx' | 'voice', label: string) => (
    <label key={k} style={{ display: 'grid', gap: 4, minWidth: 160 }}>{label} {Math.round(v[k] * 100)}
      <input type="range" min={0} max={1} step={0.05} value={v[k]} onChange={(e) => { sound.volumes = { [k]: Number(e.target.value) } as Partial<Volumes> }} />
    </label>
  )
  const show = () => {
    for (let i = 0; i < 22; i++) { const at = i * 260 + Math.random() * 200; sound.boom(at + 200 + Math.random() * 1500, 0.3 + Math.random() * 0.7) }
  }
  return (
    <main style={{ display: 'grid', gap: 32, padding: 32, maxWidth: 1280, margin: '0 auto' }}>
      <header style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'end' }}>
        <h1 style={{ fontFamily: 'var(--display)', fontWeight: 400, fontSize: 40, marginRight: 'auto' }}>Sound check</h1>
        {slider('music', 'Music')}{slider('fx', 'Effects')}{slider('voice', 'Host')}
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={v.muted} onChange={(e) => { sound.volumes = { muted: e.target.checked } }} />Mute</label>
        <span role="status">{sound.running ? 'Sound is on' : 'Sound is off: press any button'}</span>
      </header>
      <Part title="Music"><div style={grid}>
        {TRACKS.map(([t, label]) => <button key={t} style={button(sound.track === t)} onClick={play(() => sound.music(t))}>{t}<br /><small style={{ fontWeight: 400 }}>{label}</small></button>)}
        <button style={button()} onClick={() => sound.music(null)}>Stop music</button>
      </div></Part>
      <Part title="Effects"><div style={grid}>
        {FX.map((f) => <button key={f} style={button()} onClick={play(() => sound.fx(f))}>{f}<br /><small style={{ fontWeight: 400 }}>{(FX_MS[f] / 1000).toFixed(1)} s</small></button>)}
        <button style={button()} onClick={play(() => { for (let i = 0; i < 12; i++) sound.fx('pop', { at: i * 60, pitch: tone(i) }) })}>12 pops in a row</button>
        <button style={button()} onClick={play(() => { for (let i = 0; i < 5; i++) sound.fx('tick', { at: i * 1000, pitch: i * 2 }) })}>Last five ticks</button>
        <button style={button()} onClick={play(() => { sound.fx('drumroll'); sound.fx('tada', { at: 2450 }); sound.fx('cheer', { at: 2700 }) })}>Drumroll, tada, cheer</button>
      </div></Part>
      <Part title="Fireworks, voice and scenes"><div style={grid}>
        <button style={button()} onClick={play(() => sound.boom(150, 1))}>Big and close</button>
        <button style={button()} onClick={play(() => sound.boom(1800, 0.8))}>Out over the sea</button>
        <button style={button()} onClick={play(show)}>Six seconds of fireworks</button>
        <button style={button()} onClick={play(() => { void sound.say(host) })}>Pretend host speaks</button>
        <button style={button()} onClick={() => sound.stopVoice()}>Stop the host</button>
        <button style={button()} onClick={() => sound.newScene()}>New scene (cut effects)</button>
        <button style={button()} onClick={play(() => { sound.music('final10', { fadeMs: 100 }); setTimeout(() => { sound.music('party'); sound.fx('bell'); sound.fx('cheer', { at: 300 }); show() }, 10040) })}>Midnight, all of it</button>
      </div></Part>
    </main>
  )
}
