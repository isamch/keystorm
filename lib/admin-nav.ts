export type AdminTab = 'overview' | 'settings' | 'users' | 'rooms' | 'tournaments' | 'events' | 'content' | 'audit' | 'profile'

export type AdminNavItem = {
  id: AdminTab
  label: string
  href: string
  note: string
}

export const ADMIN_NAV: AdminNavItem[] = [
  { id: 'overview', label: 'Overview', href: '/admin', note: 'The health of the arena, at a glance.' },
  { id: 'settings', label: 'Game settings', href: '/admin/settings', note: 'Every default, flag, and gate in one place.' },
  { id: 'users', label: 'Users', href: '/admin/users', note: 'Roles, verification, and account status.' },
  { id: 'rooms', label: 'Rooms', href: '/admin/rooms', note: 'Live lobbies and room policy.' },
  { id: 'tournaments', label: 'Tournaments', href: '/admin/tournaments', note: 'Scheduled races, entry fees, and prize pools.' },
  { id: 'events', label: 'Events', href: '/admin/events', note: 'Platform-wide surges, banners, and reward multipliers.' },
  { id: 'content', label: 'Content', href: '/admin/content/blog', note: 'Blog publishing and the in-game text corpus.' },
  { id: 'audit', label: 'Audit log', href: '/admin/audit', note: 'Who changed what, and when.' },
  { id: 'profile', label: 'Profile', href: '/admin/profile', note: 'Your admin identity and account access.' },
]

export type AdminContentSection = 'blog' | 'texts'

export type AdminContentSectionItem = {
  id: AdminContentSection
  label: string
  href: string
  note: string
}

export const ADMIN_CONTENT_SECTIONS: AdminContentSectionItem[] = [
  { id: 'blog', label: 'Blog', href: '/admin/content/blog', note: 'Published articles and blog visibility.' },
  { id: 'texts', label: 'Text corpus', href: '/admin/content/texts', note: 'Passages used by every game mode.' },
]

export function isContentSection(value: string): value is AdminContentSection {
  return ADMIN_CONTENT_SECTIONS.some((section) => section.id === value)
}

export function contentSectionFromPath(pathname: string): AdminContentSection {
  const match = pathname.match(/^\/admin\/content\/([^/]+)/)
  return match && isContentSection(match[1]) ? match[1] : 'blog'
}

export type SettingsSection = 'arena' | 'modes' | 'practice' | 'rooms' | 'access' | 'economy' | 'flags'

export type SettingsSectionItem = {
  id: SettingsSection
  label: string
  note: string
}

export const SETTINGS_SECTIONS: SettingsSectionItem[] = [
  { id: 'arena', label: 'Battle Royale', note: 'Elimination arena defaults' },
  { id: 'modes', label: 'Duel & Daily', note: 'Casual duel and daily gauntlet' },
  { id: 'practice', label: 'Free play', note: 'The unranked practice loop' },
  { id: 'rooms', label: 'Rooms', note: 'Public and private lobbies' },
  { id: 'access', label: 'Access & auth', note: 'Sign-in, verification, guest access' },
  { id: 'economy', label: 'Economy & maintenance', note: 'Sparks, diamonds, platform pause' },
  { id: 'flags', label: 'Feature flags', note: 'Public surfaces and mode visibility' },
]

export function isSettingsSection(value: string): value is SettingsSection {
  return SETTINGS_SECTIONS.some((section) => section.id === value)
}

export function adminTabFromPath(pathname: string): AdminTab {
  if (pathname.startsWith('/admin/settings')) return 'settings'
  if (pathname.startsWith('/admin/users')) return 'users'
  if (pathname.startsWith('/admin/rooms')) return 'rooms'
  if (pathname.startsWith('/admin/tournaments')) return 'tournaments'
  if (pathname.startsWith('/admin/events')) return 'events'
  if (pathname.startsWith('/admin/content')) return 'content'
  if (pathname.startsWith('/admin/audit')) return 'audit'
  if (pathname.startsWith('/admin/profile')) return 'profile'
  return 'overview'
}

export function settingsSectionFromPath(pathname: string): SettingsSection {
  const match = pathname.match(/^\/admin\/settings\/([^/]+)/)
  return match && isSettingsSection(match[1]) ? match[1] : 'arena'
}
