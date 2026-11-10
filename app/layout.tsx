import type { Metadata, Viewport } from 'next'
import { Archivo, IBM_Plex_Sans_Arabic, JetBrains_Mono, Noto_Sans_Tifinagh } from 'next/font/google'

import { Providers } from './providers'
import { SITE_NAME, SITE_URL } from '@/lib/site'
import './globals.css'

const archivo = Archivo({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-archivo',
  display: 'swap',
})

const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-mono-jb',
  display: 'swap',
})

const arabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic-ibm',
  display: 'swap',
})

const tifinagh = Noto_Sans_Tifinagh({
  subsets: ['tifinagh'],
  weight: '400',
  variable: '--font-noto-tifinagh',
  display: 'swap',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Keystorm — Competitive Typing Arena',
  description:
    'Typing is a sport. Keystorm is its arena: 60-second ranked duels, a daily gauntlet, a coach that explains your misses, and first-class Arabic support.',
  applicationName: SITE_NAME,
  openGraph: {
    siteName: SITE_NAME,
    type: 'website',
    locale: 'en_US',
  },
}

export const viewport: Viewport = {
  themeColor: '#0b0c0e',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${mono.variable} ${arabic.variable} ${tifinagh.variable} scroll-smooth`}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
