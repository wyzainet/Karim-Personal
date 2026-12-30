import type { Metadata } from 'next'
import { Check } from './Check'

export const metadata: Metadata = { title: 'Home check', robots: { index: false } }
export default function Page() { return <Check /> }
