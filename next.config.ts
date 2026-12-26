import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ]
  },
  async redirects() {
    return [
      { source: '/arena', destination: '/play/battle-royale', permanent: true },
      { source: '/play/arena', destination: '/play/battle-royale', permanent: true },
      { source: '/duel', destination: '/play/duel', permanent: true },
      { source: '/daily', destination: '/play/daily', permanent: true },
      { source: '/practice', destination: '/play/free-play', permanent: true },
      { source: '/play/practice', destination: '/play/free-play', permanent: true },
      { source: '/result', destination: '/play/result', permanent: true },
      { source: '/rooms', destination: '/play/rooms', permanent: true },
      { source: '/room/:roomId', destination: '/play/rooms/:roomId', permanent: true },
    ]
  },
}

export default nextConfig
