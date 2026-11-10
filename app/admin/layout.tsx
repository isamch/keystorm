import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: {
    default: 'Owner console — Keystorm',
    template: '%s — Keystorm owner',
  },
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children
}
