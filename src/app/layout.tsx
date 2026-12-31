import '@fontsource/kavoon/400.css'
import '@fontsource/averia-serif-libre/700.css'
import '@fontsource/rammetto-one/400.css'
import './globals.css'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: 'The Countdown Show',
  description: 'Seven games to midnight, for the whole family.',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#13204a' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
