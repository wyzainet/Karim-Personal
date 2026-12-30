import { notFound } from 'next/navigation'
import { Critter } from '@/ui/critter/Critter'
import { ANIMALS, HATS, TINTS, type Mood } from '@/ui/critter/looks'

const MOODS: Mood[] = ['happy', 'wow', 'sad', 'sleepy', 'wink', 'love', 'smug']

export default function DevGallery() {
  if (process.env.NODE_ENV === 'production') notFound()
  return (
    <main style={{ display: 'grid', gridTemplateColumns: 'repeat(8, 150px)', gap: 12, padding: 24, background: '#FFCB3D' }}>
      {ANIMALS.map((animal, i) => (
        <Critter key={animal} size={150} look={{ animal, hat: HATS[i % 8]!, tint: TINTS[(i * 3 + 1) % 8]! }} mood={MOODS[i % 7]} crowned={i === 10} />
      ))}
    </main>
  )
}
