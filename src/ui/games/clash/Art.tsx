import type { ReactNode } from 'react'
import type { Team } from '@/engine/types'
import { Critter } from '../../critter/Critter'

const INK = '#12302D', S = { stroke: INK, strokeWidth: 5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const

/** A team's mascot on a sledge in the team's colour. The picture is 600 x 500; the nose is at x 548, the runners at y 446. */
export const TeamSled = ({ team, w }: { team: Team; w: number }) => (
  <svg viewBox="0 0 600 500" width={w} height={(w * 5) / 6} style={{ display: 'block', overflow: 'visible' }} aria-hidden>
    <path d="M78 436 H460 Q540 436 538 350" fill="none" stroke={INK} strokeWidth="34" strokeLinecap="round" /><path d="M78 436 H460 Q540 436 538 350" fill="none" stroke="#fff3da" strokeWidth="16" strokeLinecap="round" />
    <path d="M150 430 V384 M390 430 V384" stroke={INK} strokeWidth="22" strokeLinecap="round" /><path d="M150 430 V384 M390 430 V384" stroke="#a8703c" strokeWidth="10" strokeLinecap="round" />
    <svg x="104" y="14" width="336" height="363" viewBox="-2 -12 124 134"><Critter look={team.mascot} mood="happy" size="100%" /></svg>
    <rect x="70" y="346" width="424" height="50" rx="22" fill={team.color} stroke={INK} strokeWidth="13" /><path d="M96 362 H466" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity=".45" />
  </svg>
)

const ICON: Record<string, ReactNode> = {
  Animals: <g fill="#a8673e" {...S}><ellipse cx="60" cy="78" rx="27" ry="23" /><ellipse cx="25" cy="50" rx="10.5" ry="14.5" transform="rotate(-24 25 50)" /><ellipse cx="46" cy="29" rx="11" ry="15.5" transform="rotate(-8 46 29)" /><ellipse cx="74" cy="29" rx="11" ry="15.5" transform="rotate(8 74 29)" /><ellipse cx="95" cy="50" rx="10.5" ry="14.5" transform="rotate(24 95 50)" /></g>,
  Food: <g {...S}><path d="M14 30 Q60 4 106 30 L62 112 Q59 116 56 112 Z" fill="#ffc24d" /><path d="M11 34 Q60 6 109 34 Q112 24 104 20 Q60 -2 16 20 Q8 24 11 34Z" fill="#c98343" /><circle cx="44" cy="44" r="9.5" fill="#d8493b" /><circle cx="74" cy="48" r="9.5" fill="#d8493b" /><circle cx="59" cy="76" r="8.5" fill="#d8493b" /></g>,
  'Around the World': <g {...S}><circle cx="60" cy="60" r="47" fill="#4fa3d8" /><path d="M28 28 Q44 20 56 30 Q60 42 48 48 Q46 60 34 58 Q18 52 20 40Z M66 58 Q84 48 98 62 Q98 80 84 92 Q72 94 70 80 Q60 70 66 58Z M72 20 Q84 22 90 34 Q80 40 72 32Z" fill="#5fbf7f" strokeWidth="4" /></g>,
  'Movies & Music': <g {...S}><rect x="14" y="46" width="92" height="60" rx="7" fill="#2b3a5e" /><path d="M14 46 L10 28 L98 8 L103 25 Z" fill="#fff6e4" /><path d="M28 24 L40 40 M50 19 L62 35 M72 14 L84 30" strokeWidth="8" /><path d="M50 62 L78 76 L50 91 Z" fill="#ffc24d" /></g>,
  'Science & Space': <g {...S}><circle cx="60" cy="60" r="33" fill="#e8842e" /><path d="M34 48 Q60 58 90 46 M32 70 Q60 80 88 70" fill="none" stroke="#fff1cf" strokeWidth="6" /><path d="M29 68 Q2 86 10 93 Q22 102 66 79 Q112 54 110 40 Q106 30 88 37" fill="none" stroke={INK} strokeWidth="16" /><path d="M29 68 Q2 86 10 93 Q22 102 66 79 Q112 54 110 40 Q106 30 88 37" fill="none" stroke="#ffe19a" strokeWidth="7" /></g>,
  'Everyday Things': <g {...S}><path d="M60 8 Q96 10 96 46 Q95 62 82 73 Q77 79 77 87 H43 Q43 79 38 73 Q25 62 24 46 Q24 10 60 8Z" fill="#ffdc6b" /><path d="M44 87 H76 V99 Q76 112 60 112 Q44 112 44 99 Z" fill="#9fb0c6" /><path d="M48 50 L56 58 L60 48 L64 58 L72 50 M60 60 V84" fill="none" strokeWidth="4.5" /></g>,
}
export const TopicIcon = ({ topic, size }: { topic: string; size: number }) => <svg viewBox="-2 -2 124 124" width={size} height={size} aria-hidden style={{ display: 'block', filter: 'drop-shadow(0 8px 6px rgba(5,9,28,.45))' }}>{ICON[topic] ?? ICON['Everyday Things']}</svg>
