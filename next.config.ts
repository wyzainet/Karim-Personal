import type { NextConfig } from 'next'

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  // Pictures, music and the host's voice stay on the phone: without this, every use of every picture asks the internet first.
  // After an hour a file is still shown at once and refreshed behind the scenes, so a corrected picture reaches everybody.
  headers: async () => process.env.NODE_ENV === 'production'
    ? [{ source: '/:dir(snow|sound|voice)/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=172800' }] }]
    : [],
  redirects: async () => process.env.VERCEL ? [
    // The builders' demo pages would spoil the questions
    { source: '/dev/:path*', destination: '/', permanent: false },
    // Opened from Vercel's own pages, the show has a long address that asks guests to log in, and the code on the TV would send them there.
    { source: '/:path((?!api/|_next/).*)', has: [{ type: 'host', value: 'countdown-show-.+\\.vercel\\.app' }], destination: 'https://countdown-show.vercel.app/:path', permanent: false },
  ] : [],
}

export default config
