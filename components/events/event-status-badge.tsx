import { EVENT_STATUS_LABELS, type EventStatus } from '@/lib/events'
import { EVENT_STATUS_STYLES } from '@/components/events/event-theme'

export function EventStatusBadge({ status, className = '' }: { status: EventStatus; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] ${EVENT_STATUS_STYLES[status]} ${className}`}
    >
      {status === 'live' && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-70" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-300" />
        </span>
      )}
      {EVENT_STATUS_LABELS[status]}
    </span>
  )
}
