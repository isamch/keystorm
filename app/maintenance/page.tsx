'use client'

import Link from 'next/link'

import { AppFrame } from '@/components/AppFrame'
import { useGameSettings } from '@/lib/game'

export default function MaintenancePage() {
  const { settings } = useGameSettings()

  return (
    <AppFrame active="play">
      <main className="grid flex-1 place-items-center px-5 py-16">
        <div className="max-w-md text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-warm">Maintenance</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Keystorm is being tuned</h1>
          <p className="mt-3 text-sm leading-relaxed text-mute">
            {settings.maintenanceMessage ||
              'We are making a quick update. Please check back in a few minutes.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 rounded-lg bg-warm px-4 py-2.5 text-sm font-bold text-warm-ink"
          >
            Try again
          </button>
          <p className="mt-4 text-xs text-mute">
            Owners can{' '}
            <Link href="/admin" className="text-warm hover:underline">
              open the console
            </Link>
            .
          </p>
        </div>
      </main>
    </AppFrame>
  )
}
