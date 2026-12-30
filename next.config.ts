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
  // The builders' demo pages would spoil the questions
  redirects: async () => process.env.VERCEL ? [{ source: '/dev/:path*', destination: '/', permanent: false }] : [],
}

export default config
