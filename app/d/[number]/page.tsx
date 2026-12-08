import { redirect } from 'next/navigation'

/** Shared daily cards link here; the daily route owns the live text. */
export default function SharedDailyPage() {
  redirect('/play/daily')
}
