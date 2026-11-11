import Link from 'next/link'
import { ArrowRight, Check, LockKeyhole } from 'lucide-react'

type Props = {
  title: string
  description: string
  next: string
}

export function AccountGate({ title, description, next }: Props) {
  const query = `?next=${encodeURIComponent(next)}`
  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-5 py-12 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl border border-warm/25 bg-warm/[0.07] text-warm">
        <LockKeyhole className="h-6 w-6" />
      </div>
      <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-warm">Account required</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-mute">{description}</p>

      <ul className="mt-6 grid w-full gap-2 text-left text-sm text-dim sm:grid-cols-2">
        {['Saved rating and streak', 'Human duels, rooms, and BR', 'Profile and leaderboard entry', 'Coach history and drills'].map((item) => (
          <li key={item} className="flex items-start gap-2 rounded-lg border border-line bg-panel/60 px-3 py-2.5">
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" strokeWidth={3} />
            {item}
          </li>
        ))}
      </ul>

      <div className="mt-6 flex w-full flex-col gap-2 sm:flex-row">
        <Link
          href={`/register${query}`}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-warm px-4 text-sm font-bold text-warm-ink"
        >
          Create free account <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href={`/login${query}`}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-lg border border-line px-4 text-sm font-semibold text-fg transition-colors hover:bg-raise"
        >
          Log in
        </Link>
      </div>
      <Link href="/play/free-play" className="mt-4 text-xs font-semibold text-mute transition-colors hover:text-fg">
        Or keep practising as a guest
      </Link>
    </div>
  )
}
