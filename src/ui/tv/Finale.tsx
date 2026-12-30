'use client'
import { useTv } from '../live/useShow'
import s from './tv.module.css'
/** Placeholder until the finale is built. */
export function Finale() { const { view } = useTv(); return <div className={`${s.scene} ${s.center}`}><div className={s.display} style={{ fontSize: 120 }}>{view!.phase.kind}</div></div> }
