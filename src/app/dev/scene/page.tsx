import { notFound } from 'next/navigation'
import { SceneDemo } from '@/ui/scene/SceneDemo'
import type { Level } from '@/ui/scene/stage'
import type { ShowKind } from '@/ui/scene/fireworks'

/** /dev/scene?level=3&view=scene|numbers|levels&show=small|podium|midnight&dim=1&bare=1 */
export default async function DevScene({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const q = await searchParams, n = Number(q.level ?? 6)
  return <SceneDemo level={(n >= 0 && n <= 6 ? Math.round(n) : 6) as Level} view={q.view ?? 'scene'} show={(['small', 'podium', 'midnight'].includes(q.show ?? '') ? q.show : null) as ShowKind | null} dim={q.dim === '1'} bare={q.bare === '1'} number={q.number} />
}
