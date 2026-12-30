import { notFound } from 'next/navigation'
import { SoundLab } from '@/ui/sound/SoundLab'

export default function DevSound() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <SoundLab />
}
