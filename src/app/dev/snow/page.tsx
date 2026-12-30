import { notFound } from 'next/navigation'
import { Gallery } from './Gallery'

/** /dev/snow?view=kit|parts|crowd|lobby|teams|…&n=30&long=1&practice=1: every part and screen with pretend guests */
export default async function DevSnow({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  return <Gallery q={await searchParams} />
}
