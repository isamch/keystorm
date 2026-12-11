import { CosmicBackdrop } from '@/components/CosmicBackdrop'
import { EventBanner } from '@/components/events/event-banner'
import { PlaySubnav } from '@/components/play/PlaySubnav'
import { TopBar } from '@/components/TopBar'
import type { NavKey } from '@/lib/types'

type Props = {
  active: NavKey
  quiet?: boolean
  guest?: boolean
  children: React.ReactNode
}

/** Shared chrome for every in-app screen: ambient backdrop, top bar, full-height shell. */
export function AppFrame({ active, quiet = false, guest = false, children }: Props) {
  return (
    <div className="relative flex h-dvh flex-col overflow-x-clip text-fg">
      <CosmicBackdrop active={active} quiet={quiet} />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <TopBar active={active} quiet={quiet} guest={guest} />
        <EventBanner />
        <PlaySubnav quiet={quiet} />
        {children}
      </div>
    </div>
  )
}
