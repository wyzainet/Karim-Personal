'use client'
import { useEffect, useRef, useState } from 'react'
import { BulbNumber, preloadBulbNumbers } from './BulbNumber'
import { Fireworks } from './Fireworks'
import type { FireworksEngine, ShellKind, ShowKind } from './fireworks'
import { Rooftop } from './Rooftop'
import type { Level } from './stage'

const KINDS: ShellKind[] = ['peony', 'chrysanthemum', 'willow', 'palm', 'ring', 'heart', 'crossette', 'crackle', 'mine']
const btn = (on = false) => ({ padding: '8px 14px', borderRadius: 10, border: 0, cursor: 'pointer', background: on ? '#FFC93C' : '#ffffffe6', color: '#1B1033', fontWeight: 700 }) as const

/** Development only: everything in this folder, to look at and press. */
export function SceneDemo(p: { level: Level; view: string; show: ShowKind | null; dim: boolean; bare: boolean; number?: string }) {
  const [level, setLevel] = useState(p.level), [dim, setDim] = useState(p.dim), [show, setShow] = useState(p.show), [lit, setLit] = useState(true), [num, setNum] = useState(p.number ?? ''), [info, setInfo] = useState('')
  const engine = useRef<FireworksEngine>(null)
  useEffect(() => {
    (window as unknown as { scene: unknown }).scene = { setLevel, setShow, setDim, setLit, setNum, engine }
    const t = setInterval(() => { const s = engine.current?.stats; if (s && !p.bare) setInfo(`${s.fps} fps, ${s.cpuMs.toFixed(2)} ms per frame (worst ${s.worstCpuMs.toFixed(1)}), ${s.sparks} sparks, quality ${s.quality.toFixed(2)}`) }, 1000)
    return () => clearInterval(t)
  }, [p.bare])
  preloadBulbNumbers(p.view === 'numbers' ? undefined : num)

  if (p.view === 'levels') return <main style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, padding: 10, background: '#000' }}>{([6, 5, 4, 3, 2, 1, 0] as const).map((l) => <div key={l} style={{ position: 'relative', aspectRatio: '16/9' }}><Rooftop level={l} /></div>)}</main>
  if (p.view === 'numbers') return (
    <main style={{ position: 'fixed', inset: 0, overflow: 'auto' }}><Rooftop level={level} dim={dim}>
      <div style={{ display: 'grid', gap: 40, padding: '130px 60px' }}>
        <div>{['0123456789'].map((v) => <BulbNumber key={v} value={v} size={260} lit={lit} />)}</div>
        <div style={{ display: 'flex', gap: 60, alignItems: 'center' }}><BulbNumber value="12:59" size={120} lit={lit} /><BulbNumber value="0:07" size={180} lit={!lit} /><BulbNumber value="6" size={360} lit={lit} /><button style={btn(lit)} onClick={() => setLit(!lit)}>Switch</button></div>
      </div></Rooftop></main>
  )
  return (
    <main style={{ position: 'fixed', inset: 0 }}>
      <Rooftop level={level} dim={dim} sky={<Fireworks show={show} engineRef={engine} />}>
        {num && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><BulbNumber value={num} size={700} lit={lit} /></div>}
        {!p.bare && <div style={{ position: 'absolute', left: 20, right: 20, bottom: 20, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: 15 }}>
          {([6, 5, 4, 3, 2, 1, 0] as const).map((l) => <button key={l} style={btn(l === level)} onClick={() => setLevel(l)}>{l}</button>)}
          <button style={btn(dim)} onClick={() => setDim(!dim)}>Dim</button><button style={btn(!!num)} onClick={() => setNum(num ? '' : String(level))}>Number</button><button style={btn(lit)} onClick={() => setLit(!lit)}>Bulbs</button>
          {(['small', 'podium', 'midnight'] as const).map((s) => <button key={s} style={btn(show === s)} onClick={() => { if (show === s) engine.current?.show(s); else setShow(s) }}>{s}</button>)}<button style={btn()} onClick={() => { setShow(null); engine.current?.stop() }}>Stop</button>
          {KINDS.map((k) => <button key={k} style={btn()} onClick={() => engine.current?.launch({ kind: k })}>{k}</button>)}
          <a href="?view=numbers&level=2" style={{ color: '#fff' }}>numbers</a><a href="?view=levels" style={{ color: '#fff' }}>all levels</a><span style={{ background: '#0008', padding: '6px 10px', borderRadius: 8 }}>{info}</span>
        </div>}
      </Rooftop>
    </main>
  )
}
