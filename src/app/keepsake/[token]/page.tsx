import { connection } from 'next/server'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { boot } from '@/server/boot'
import { Keep } from './Keep'
import s from './keep.module.css'

export const metadata: Metadata = { title: "The Countdown Show: New Year's Eve 2026", description: 'Everything that happened on the last night of 2026.', robots: { index: false, follow: false, noarchive: true, noimageindex: true }, referrer: 'no-referrer' }

/** One evening, kept. The long address is the only key, so it is never listed anywhere. */
export default async function KeepsakePage({ params }: { params: Promise<{ token: string }> }) {
  await connection() // always from the stored evening, never from a copy made earlier
  const { token } = await params, k = await boot().service.keepsakePage(token)
  if (k === 'none') notFound()
  if (k === 'early') return <main className={s.early}><h1>Not yet!</h1><p>The show is still on. Come back when the winner is standing on the podium.</p></main>
  return <Keep k={k} />
}
