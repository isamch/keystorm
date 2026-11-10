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
    <div className="relative flex h-screen flex-col text-fg">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
        <div className="landing-ambient absolute inset-0 opacity-75" />
        <div className="landing-dots absolute inset-0 opacity-30" />
        <div className="landing-noise absolute inset-0" />
      </div>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <TopBar active={active} quiet={quiet} guest={guest} />
        {children}
      </div>
    </div>
  )
}
