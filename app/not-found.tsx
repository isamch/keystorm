import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="grid h-screen place-items-center bg-ink px-6 text-center text-fg">
      <div>
        <p className="font-mono text-sm text-warm">404</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">This page never crossed the finish line.</h1>
        <Link
          href="/play/daily"
          className="mt-6 inline-flex rounded-lg bg-warm px-5 py-2.5 text-sm font-bold text-warm-ink transition-transform active:scale-[0.98]"
        >
          Back to the Gauntlet
        </Link>
      </div>
    </div>
  )
}
