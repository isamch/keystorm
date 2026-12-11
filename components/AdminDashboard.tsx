'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Activity,
  ArrowUpRight,
  Ban,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleDot,
  Copy,
  Crown,
  Coins,
  DoorOpen,
  ExternalLink,
  FileText,
  Files,
  Flag,
  Keyboard,
  LayoutDashboard,
  Loader2,
  Mail,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  SlidersHorizontal,
  Trash2,
  Swords,
  Trophy,
  UserPlus,
  UserRound,
  Users,
  X,
} from 'lucide-react'

import { CosmicBackdrop } from '@/components/CosmicBackdrop'
import { AdminPagination, useAdminPagination } from '@/components/admin-controls'
import { EventsPane } from '@/components/admin-events'
import { TournamentsPane } from '@/components/admin-tournaments'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DiamondIcon, SparkIcon } from '@/components/economy/currency'
import { DEMO_WALLET } from '@/lib/mock-data'
import { Wordmark } from '@/components/TopBar'
import {
  type AdminUser,
  type UserEvent,
  type UserRole,
  type UserStatus,
  deleteUser,
  inviteUser,
  loadUserLog,
  loadUsers,
  logUserEvent,
  updateUser,
} from '@/lib/admin-users'
import {
  closeAdminRoom,
  deleteAdminText,
  fetchAdminAudit,
  fetchAdminRooms,
  fetchAdminTexts,
  fetchAdminUsers,
  removeAdminUser,
  resetArenaSeason,
  saveAdminText,
  setAdminUserRole,
  setAdminUserStatus,
  type AdminText,
  type AdminTextInput,
} from '@/lib/admin-api'
import {
  ADMIN_CONTENT_SECTIONS,
  ADMIN_NAV,
  SETTINGS_SECTIONS,
  adminTabFromPath,
  contentSectionFromPath,
  settingsSectionFromPath,
  type AdminTab,
  type SettingsSection,
} from '@/lib/admin-nav'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { BLOG_POSTS } from '@/lib/blog'
import { fetchRunRewards, saveRunRewards } from '@/lib/rewards'
import { type SessionUser, useSession } from '@/lib/session'
import {
  CATEGORY_LABELS,
  DEFAULT_SETTINGS,
  type AdminLog,
  type GameSettings,
  type Room,
  clearSettingsDraft,
  loadAdminLog,
  loadRooms,
  loadSettingsDraft,
  logAdminChange,
  finishRoom,
  saveServerGameSettings,
  saveSettingsDraft,
  useGameSettings,
} from '@/lib/game'

const TAB_ICONS: Record<AdminTab, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  settings: SlidersHorizontal,
  users: Users,
  rooms: DoorOpen,
  tournaments: Trophy,
  events: CalendarDays,
  content: BookOpen,
  audit: FileText,
  profile: UserRound,
}

const SETTINGS_ICONS: Record<SettingsSection, typeof LayoutDashboard> = {
  arena: CircleDot,
  modes: Swords,
  practice: Keyboard,
  rooms: DoorOpen,
  access: ShieldCheck,
  economy: Coins,
  flags: Flag,
}

const WEEK = [38, 54, 47, 72, 66, 83, 78]

const DEMO_OWNER: SessionUser = {
  name: 'Isam B.',
  handle: 'isam',
  email: 'isam@keystorm.gg',
  provider: 'google',
  role: 'owner',
  wallet: DEMO_WALLET,
  createdAt: Date.now(),
}

export function AdminDashboard() {
  const pathname = usePathname()
  const router = useRouter()
  const { session } = useSession()
  const profile = session ?? DEMO_OWNER
  const { settings, update, reset } = useGameSettings()
  const tab = adminTabFromPath(pathname)
  const settingsSection = settingsSectionFromPath(pathname)
  const contentSection = contentSectionFromPath(pathname)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [form, setFormState] = useState<GameSettings>(settings)
  const [draft, setDraft] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [logs, setLogs] = useState<AdminLog[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [userLog, setUserLog] = useState<UserEvent[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<UserRole>('player')
  const [refreshing, setRefreshing] = useState(false)

  const setForm = useCallback((next: GameSettings) => {
    setFormState(next)
    saveSettingsDraft(next)
    setDraft(true)
  }, [])

  useEffect(() => {
    const stored = loadSettingsDraft()
    if (stored) {
      setFormState(stored)
      setDraft(true)
      return
    }
    setFormState(settings)
    setDraft(false)
  }, [settings])

  useEffect(() => {
    let active = true
    fetchRunRewards()
      .then((rewards) => {
        if (!active || !rewards || loadSettingsDraft()) return
        setFormState((current) => ({
          ...current,
          sparksPerRace: rewards.sparks,
          dailyDiamonds: rewards.dailyDiamonds,
        }))
        update({ sparksPerRace: rewards.sparks, dailyDiamonds: rewards.dailyDiamonds }, false)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [update])

  const refreshAdmin = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLogs(loadAdminLog())
      setUsers(loadUsers())
      setUserLog(loadUserLog())
      setRooms(loadRooms())
      return
    }

    const [serverUsers, serverRooms, serverAudit] = await Promise.all([
      fetchAdminUsers(),
      fetchAdminRooms(),
      fetchAdminAudit(100),
    ])

    if (serverUsers) setUsers(serverUsers)
    if (serverRooms) setRooms(serverRooms)
    if (serverAudit) {
      setLogs(serverAudit.filter((event): event is AdminLog => !('action' in event)))
      setUserLog(serverAudit.filter((event): event is UserEvent => 'action' in event))
    }
  }, [])

  useEffect(() => {
    void refreshAdmin()
  }, [refreshAdmin])

  const refreshNow = useCallback(async () => {
    if (refreshing) return
    setRefreshing(true)
    try {
      await refreshAdmin()
    } finally {
      setRefreshing(false)
    }
  }, [refreshAdmin, refreshing])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.key !== '/' || target?.closest('input, textarea, select, [contenteditable]')) return
      const search = document.querySelector<HTMLInputElement>('[data-admin-search]')
      if (!search) return
      event.preventDefault()
      search.focus()
      search.select()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 3200)
    return () => window.clearTimeout(id)
  }, [notice])

  const copy = ADMIN_NAV.find((item) => item.id === tab) ?? ADMIN_NAV[0]
  const sectionCopy = SETTINGS_SECTIONS.find((item) => item.id === settingsSection) ?? SETTINGS_SECTIONS[0]
  const contentCopy =
    ADMIN_CONTENT_SECTIONS.find((item) => item.id === contentSection) ?? ADMIN_CONTENT_SECTIONS[0]

  const save = async () => {
    if (saving) return
    const errors = validate(form)
    if (errors.length) {
      setError(errors[0])
      setNotice(null)
      return
    }

    setSaving(true)
    setError(null)
    const before = settings

    // Commit on the server first; only then mirror locally and audit it.
    const settingsSync = await saveServerGameSettings(form)
    if (!settingsSync.ok) {
      setSaving(false)
      setError(`The server rejected the settings: ${settingsSync.error}`)
      setNotice(null)
      return
    }

    update(form, true)
    clearSettingsDraft()
    setDraft(false)
    setLogs(logAdminChange(before, form))

    const sync = await saveRunRewards(form.sparksPerRace, form.dailyDiamonds)
    setSaving(false)

    if (sync.error) {
      setError(`Settings saved, but reward sync failed: ${sync.error}`)
      setNotice(null)
      return
    }
    setNotice(sync.saved ? 'Settings saved. Rewards are live.' : 'Settings saved. New sessions will use these defaults.')
  }

  const resetAll = async () => {
    if (saving) return
    setSaving(true)
    setError(null)
    const before = settings

    const settingsSync = await saveServerGameSettings(DEFAULT_SETTINGS)
    if (!settingsSync.ok) {
      setSaving(false)
      setError(`The server rejected the defaults: ${settingsSync.error}`)
      setNotice(null)
      return
    }

    reset(true)
    clearSettingsDraft()
    setDraft(false)
    setFormState(DEFAULT_SETTINGS)
    setLogs(logAdminChange(before, DEFAULT_SETTINGS))

    const sync = await saveRunRewards(DEFAULT_SETTINGS.sparksPerRace, DEFAULT_SETTINGS.dailyDiamonds)
    setSaving(false)

    if (sync.error) {
      setError(`Defaults restored, but reward sync failed: ${sync.error}`)
      setNotice(null)
      return
    }
    setNotice(sync.saved ? 'Defaults restored. Rewards reset.' : 'Defaults restored.')
  }

  const changeRole = async (user: AdminUser, role: UserRole) => {
    if (user.role === 'owner' && role !== 'owner') {
      setNotice('The platform owner cannot be demoted here.')
      return
    }
    if (role === 'owner' && user.role !== 'owner') {
      setNotice('Ownership transfer is not available in this console.')
      return
    }
    if (isSupabaseConfigured()) {
      const result = await setAdminUserRole(user.id, role)
      if (!result.ok) {
        setNotice(result.error ?? 'Could not change the role.')
        return
      }
      await refreshAdmin()
      setNotice(`${user.handle} is now ${role}.`)
      return
    }
    setUsers(updateUser(user.id, { role }))
    setUserLog(logUserEvent({ actor: 'isam', target: user.handle, action: 'Role changed', detail: `${user.role} → ${role}` }))
    setNotice(`${user.handle} is now ${role}.`)
  }

  const toggleStatus = async (user: AdminUser) => {
    const next: UserStatus = user.status === 'active' ? 'suspended' : 'active'
    if (isSupabaseConfigured()) {
      const result = await setAdminUserStatus(user.id, next)
      if (!result.ok) {
        setNotice(result.error ?? 'Could not change the status.')
        return
      }
      await refreshAdmin()
      setNotice(`${user.handle} is now ${next}.`)
      return
    }
    setUsers(updateUser(user.id, { status: next }))
    setUserLog(
      logUserEvent({
        actor: 'isam',
        target: user.handle,
        action: next === 'active' ? 'Account restored' : 'Account suspended',
        detail: next,
      }),
    )
    setNotice(`${user.handle} is now ${next}.`)
  }

  const removeUser = async (user: AdminUser) => {
    if (user.role === 'owner') {
      setNotice('The platform owner cannot be removed.')
      return
    }
    if (isSupabaseConfigured()) {
      const result = await removeAdminUser(user.id)
      if (!result.ok) {
        setNotice(result.error ?? 'Could not remove the user.')
        return
      }
      await refreshAdmin()
      setNotice(`${user.handle} removed.`)
      return
    }
    setUsers(deleteUser(user.id))
    setUserLog(logUserEvent({ actor: 'isam', target: user.handle, action: 'Account removed', detail: 'mock' }))
    setNotice(`${user.handle} removed.`)
  }

  const sendInvite = () => {
    const email = inviteEmail.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNotice('Enter a valid email address.')
      return
    }
    if (users.some((user) => user.email.toLowerCase() === email)) {
      setNotice('That email is already in the list.')
      return
    }
    setUsers(inviteUser(email, inviteRole))
    setUserLog(logUserEvent({ actor: 'isam', target: email, action: 'Invite sent', detail: inviteRole }))
    setInviteEmail('')
    setNotice(`Invite for ${email} queued locally — email delivery needs the server admin key.`)
  }

  const closeRoom = async (room: Room) => {
    if (isSupabaseConfigured() && room.id) {
      const result = await closeAdminRoom(room.id)
      if (!result.ok) {
        setNotice(result.error ?? 'Could not close the room.')
        return
      }
      await refreshAdmin()
      setNotice(`Room ${room.roomCode} closed.`)
      return
    }
    finishRoom(room.roomCode)
    setRooms(loadRooms())
    setNotice(`Room ${room.roomCode} closed.`)
  }

  const filteredUsers = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return users.filter((user) => {
      const matchesQuery =
        !needle ||
        user.name.toLowerCase().includes(needle) ||
        user.handle.toLowerCase().includes(needle) ||
        user.email.toLowerCase().includes(needle)
      const matchesRole = roleFilter === 'all' || user.role === roleFilter
      const matchesStatus = statusFilter === 'all' || user.status === statusFilter
      return matchesQuery && matchesRole && matchesStatus
    })
  }, [users, query, roleFilter, statusFilter])

  const stats = {
    users: users.length,
    active: users.filter((user) => user.status === 'active').length,
    pending: users.filter((user) => user.status === 'pending').length,
    suspended: users.filter((user) => user.status === 'suspended').length,
    liveRooms: rooms.filter((room) => room.status === 'live').length,
  }

  const activity = [...logs, ...userLog].sort((a, b) => b.at - a.at)

  return (
    <div className="relative flex h-dvh flex-col text-fg">
      <CosmicBackdrop active="admin" />
      <div className="relative z-10 flex min-h-0 flex-1">
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-[264px] shrink-0 flex-col border-r border-line bg-ink/95 backdrop-blur-xl transition-transform duration-300 lg:static lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-line px-5">
            <Link href="/" aria-label="Keystorm home">
              <Wordmark />
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute lg:hidden"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="px-4 pt-5">
            <div className="flex items-center gap-2 rounded-lg border border-warm/25 bg-warm/[0.06] px-3 py-2">
              <Crown className="h-4 w-4 text-warm" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-warm">Owner console</p>
                <p className="font-mono text-[10px] text-mute">{session ? 'live account · Supabase' : 'mock access · local data'}</p>
              </div>
            </div>
          </div>

          <nav className="mt-5 flex-1 space-y-1 overflow-y-auto px-3 scrollbar-elegant">
            <p className="px-2 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-faint">Workspace</p>
            {ADMIN_NAV.map((item) => {
              const Icon = TAB_ICONS[item.id]
              const active = tab === item.id
              const badge = item.id === 'users' && stats.pending > 0 ? stats.pending : null
              return (
                <div key={item.id}>
                  <Link
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                      active ? 'bg-raise text-fg' : 'text-mute hover:bg-raise/60 hover:text-fg'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-warm' : ''}`} />
                    <span className="flex-1 text-left">{item.label}</span>
                    {badge ? (
                      <span className="rounded-full bg-warm px-1.5 py-0.5 text-[10px] font-bold text-warm-ink">
                        {badge}
                      </span>
                    ) : active ? (
                      <ChevronRight className="h-3.5 w-3.5 text-mute" />
                    ) : null}
                  </Link>
                  {item.id === 'content' && (
                    <div className="ml-5 mt-1 space-y-0.5 border-l border-line pl-3">
                      {ADMIN_CONTENT_SECTIONS.map((sub) => {
                        const SubIcon = sub.id === 'blog' ? BookOpen : FileText
                        const subActive = tab === 'content' && contentSection === sub.id
                        return (
                          <Link
                            key={sub.id}
                            href={sub.href}
                            onClick={() => setSidebarOpen(false)}
                            aria-current={subActive ? 'page' : undefined}
                            className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                              subActive ? 'bg-warm/[0.08] text-warm' : 'text-mute hover:bg-raise/50 hover:text-fg'
                            }`}
                          >
                            <SubIcon className="h-3.5 w-3.5" />
                            <span className="flex-1">{sub.label}</span>
                            {subActive && <ChevronRight className="h-3 w-3" />}
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>

          <div className="border-t border-line p-4">
            <div className="rounded-xl border border-line bg-panel/60 p-3">
              <Link href="/admin/profile" className="flex items-center gap-2 rounded-lg p-1 transition-colors hover:bg-raise">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-warm text-xs font-bold text-warm-ink">
                  {initials(profile.name)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{profile.name}</p>
                  <p className="truncate text-[10px] text-mute">{roleLabel(profile.role)} · {profile.handle}</p>
                </div>
                <ChevronRight className="ml-auto h-3.5 w-3.5 shrink-0 text-faint" />
              </Link>
              <Link
                href="/play"
                className="mt-3 flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs font-semibold text-mute transition-colors hover:text-fg"
              >
                Back to game <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </aside>

        {sidebarOpen && (
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-ink/70 backdrop-blur-sm lg:hidden"
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-ink/55 px-4 backdrop-blur-xl sm:px-6">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-lg border border-line text-mute lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-mute">
                Admin / {copy.label}
                {tab === 'settings' && ` / ${sectionCopy.label}`}
                {tab === 'content' && ` / ${contentCopy.label}`}
              </p>
              <h1 className="truncate text-lg font-bold tracking-tight">
                {tab === 'settings'
                  ? sectionCopy.label
                  : tab === 'content'
                    ? contentCopy.label
                    : copy.label}
              </h1>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <div className="relative hidden md:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && tab !== 'users') router.push('/admin/users')
                  }}
                  placeholder="Find a user…"
                  aria-label="Find a user"
                  className="h-9 w-52 rounded-lg border border-line bg-panel/70 pl-9 pr-3 text-xs text-fg outline-none placeholder:text-faint focus:border-warm/50"
                />
              </div>
              <button
                type="button"
                onClick={() => void refreshNow()}
                disabled={refreshing}
                aria-label="Refresh admin data"
                title="Refresh admin data"
                className="grid h-9 w-9 place-items-center rounded-lg border border-line text-mute transition-colors hover:text-fg disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                aria-label="Notifications"
                className="relative grid h-9 w-9 place-items-center rounded-lg border border-line text-mute transition-colors hover:text-fg"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-warm" />
              </button>
              <Link
                href="/play"
                className="hidden h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-mute transition-colors hover:text-fg sm:inline-flex"
              >
                View game <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </header>

          <main className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-sm text-mute">
                    {tab === 'settings' ? sectionCopy.note : tab === 'content' ? contentCopy.note : copy.note}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-mute">
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${settings.maintenanceMode ? 'border-err/30 bg-err/10 text-err' : 'border-ok/25 bg-ok/[0.06] text-ok'}`}>
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      {settings.maintenanceMode ? 'Maintenance mode' : 'All systems live'}
                    </span>
                    <span>{roleLabel(profile.role)}</span>
                    <span className="h-1 w-1 rounded-full bg-faint" />
                    <span>{session ? 'Live session' : 'Mock data'}</span>
                  </div>
                </div>
                {(tab === 'settings' || (tab === 'content' && contentSection === 'blog')) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {draft && (
                      <span className="hidden rounded-full border border-warm/30 bg-warm/[0.07] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-warm sm:inline-flex">
                        Unsaved draft
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={resetAll}
                      disabled={saving}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-mute transition-colors hover:text-fg disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <RotateCcw className="h-4 w-4" /> Reset
                    </button>
                    <button
                      type="button"
                      onClick={save}
                      disabled={saving}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-warm px-4 text-sm font-bold text-warm-ink transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save changes'}
                    </button>
                  </div>
                )}
              </div>

              {error && <p className="mt-4 rounded-lg border border-err/30 bg-err/10 px-4 py-3 text-sm text-err">{error}</p>}

              {tab === 'overview' && (
                <Overview
                  stats={stats}
                  rooms={rooms}
                  settings={settings}
                  activity={activity}
                  onOpenUsers={() => router.push('/admin/users')}
                  onOpenContent={() => router.push('/admin/content/blog')}
                  onOpenEvents={() => router.push('/admin/events')}
                />
              )}
              {tab === 'settings' && <SettingsPane form={form} setForm={setForm} section={settingsSection} />}
              {tab === 'users' && (
                <UsersPane
                  users={users}
                  filtered={filteredUsers}
                  query={query}
                  setQuery={setQuery}
                  roleFilter={roleFilter}
                  setRoleFilter={setRoleFilter}
                  statusFilter={statusFilter}
                  setStatusFilter={setStatusFilter}
                  inviteEmail={inviteEmail}
                  setInviteEmail={setInviteEmail}
                  inviteRole={inviteRole}
                  setInviteRole={setInviteRole}
                  sendInvite={sendInvite}
                  changeRole={changeRole}
                  toggleStatus={toggleStatus}
                  removeUser={removeUser}
                />
              )}
              {tab === 'rooms' && <RoomsPane rooms={rooms} closeRoom={closeRoom} settings={settings} />}
              {tab === 'tournaments' && <TournamentsPane />}
              {tab === 'events' && <EventsPane />}
              {tab === 'content' &&
                (contentSection === 'blog' ? (
                  <BlogPane form={form} setForm={setForm} />
                ) : (
                  <TextCorpusPane />
                ))}
              {tab === 'audit' && <AuditPane activity={activity} />}
              {tab === 'profile' && <ProfilePane profile={profile} />}
            </div>
          </main>
        </div>
      </div>

      {notice && (
        <div className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-ok/30 bg-ink/95 px-4 py-3 text-sm text-fg shadow-2xl backdrop-blur-xl">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
          <p>{notice}</p>
        </div>
      )}
    </div>
  )
}

function Overview({
  stats,
  rooms,
  settings,
  activity,
  onOpenUsers,
  onOpenContent,
  onOpenEvents,
}: {
  stats: { users: number; active: number; pending: number; suspended: number; liveRooms: number }
  rooms: Room[]
  settings: GameSettings
  activity: (AdminLog | UserEvent)[]
  onOpenUsers: () => void
  onOpenContent: () => void
  onOpenEvents: () => void
}) {
  return (
    <div className="mt-6 space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Users} label="Users" value={String(stats.users)} note={`${stats.active} active`} tone="warm" />
        <Metric icon={ShieldCheck} label="Pending" value={String(stats.pending)} note="Email verification" tone="cold" />
        <Metric icon={DoorOpen} label="Rooms" value={String(rooms.length)} note={`${stats.liveRooms} live now`} tone="ok" />
        <Metric icon={Ban} label="Suspended" value={String(stats.suspended)} note="Manual review" tone="err" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
        <Panel title="Weekly activity" note="Mock sessions · last 7 days">
          <div className="flex h-44 items-end gap-2">
            {WEEK.map((value, index) => (
              <div key={index} className="flex h-full flex-1 flex-col items-center">
                <div className="flex h-[calc(100%-1.5rem)] w-full items-end rounded-t-md bg-raise/60">
                  <div
                    className="w-full rounded-t-md bg-gradient-to-t from-warm/45 to-warm"
                    style={{ height: `${value}%` }}
                  />
                </div>
                <span className="mt-2 font-mono text-[10px] text-mute">{['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
            <span className="text-mute">Peak: Saturday</span>
            <span className="font-mono text-ok">+18.4% vs last week</span>
          </div>
        </Panel>

        <Panel title="System status" note="Mock services">
          <div className="space-y-2.5">
            <StatusRow label="Auth" value={settings.googleAuthEnabled ? 'Google + email' : 'Email only'} ok />
            <StatusRow label="Email verification" value={settings.requireEmailVerification ? 'Required' : 'Optional'} ok />
            <StatusRow label="Battle Royale" value={settings.flags.arena ? 'Enabled' : 'Paused'} ok={settings.flags.arena} />
            <StatusRow label="Free play" value={settings.flags.practice ? 'Enabled' : 'Paused'} ok={settings.flags.practice} />
            <StatusRow label="Blog" value={settings.flags.blog ? 'Published' : 'Hidden'} ok={settings.flags.blog} />
            <StatusRow label="Maintenance" value={settings.maintenanceMode ? 'On' : 'Off'} ok={!settings.maintenanceMode} />
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
        <Panel title="Recent activity" note="Settings and user changes">
          {activity.length === 0 ? (
            <p className="text-sm text-mute">No activity yet. Change a setting or invite a user.</p>
          ) : (
            <div className="divide-y divide-line">
              {activity.slice(0, 6).map((event) => (
                <div key={event.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-raise text-mute">
                    {'action' in event ? <Activity className="h-4 w-4" /> : <SlidersHorizontal className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {'action' in event ? `${event.action} · ${event.target}` : 'Game settings updated'}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-mute">
                      {'detail' in event ? event.detail : 'New defaults saved for future sessions'}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-mute">{relativeTime(event.at)}</span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title="Quick actions" note="Admin shortcuts">
            <div className="grid gap-2">
              <QuickAction icon={UserPlus} label="Manage users" onClick={onOpenUsers} />
              <QuickAction icon={Sparkles} label="Manage live events" onClick={onOpenEvents} />
              <QuickAction icon={BookOpen} label="Review blog content" onClick={onOpenContent} />
              <Link href="/play" className="flex items-center gap-3 rounded-lg border border-line bg-ink/30 px-3 py-2.5 text-sm font-semibold text-dim transition-colors hover:border-warm/40 hover:text-warm">
                <ExternalLink className="h-4 w-4" /> Open the game
                <ArrowUpRight className="ml-auto h-3.5 w-3.5" />
              </Link>
            </div>
          </Panel>

          <Panel title="Owner note" note="Read-only">
            <p className="text-sm leading-relaxed text-mute">
              Production access should be restricted to the <span className="font-mono text-dim">owner</span> role.
              This prototype stores owners, users, and audit entries locally on the device.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  )
}

function SettingsPane({
  form,
  setForm,
  section,
}: {
  form: GameSettings
  setForm: (settings: GameSettings) => void
  section: SettingsSection
}) {
  const active = SETTINGS_SECTIONS.find((item) => item.id === section) ?? SETTINGS_SECTIONS[0]
  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-xl border border-line bg-panel/65 p-2">
          <p className="px-2 pb-2 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-faint">Settings</p>
          <nav className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:block lg:space-y-1">
            {SETTINGS_SECTIONS.map((item) => {
              const Icon = SETTINGS_ICONS[item.id]
              const isActive = item.id === section
              return (
                <Link
                  key={item.id}
                  href={`/admin/settings/${item.id}`}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors lg:w-full lg:text-sm ${
                    isActive ? 'bg-raise text-fg' : 'text-mute hover:bg-raise/60 hover:text-fg'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? 'text-warm' : ''}`} />
                  <span className="text-left leading-tight">{item.label}</span>
                  {isActive && <ChevronRight className="ml-auto hidden h-3.5 w-3.5 text-mute lg:block" />}
                </Link>
              )
            })}
          </nav>
        </div>
        <div className="mt-3 hidden rounded-xl border border-line bg-panel/45 p-3 lg:block">
          <p className="text-xs font-semibold text-dim">{active.label}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-mute">{active.note}. Save changes applies the full settings snapshot.</p>
        </div>
      </aside>

      <div className="min-w-0">
        {section === 'arena' && (
          <Section title="Battle Royale" note="Elimination arena defaults">
            <NumberField label="Total players" value={form.brDefaultPlayers} min={2} max={100} onChange={(v) => setForm({ ...form, brDefaultPlayers: v })} hint="Default: 5 players." />
            <NumberField label="Rounds" value={form.brRounds} min={1} max={10} onChange={(v) => setForm({ ...form, brRounds: v })} hint="Default 3 rounds: 5 → 3 → 2 → 1." />
            <NumberField label="Round seconds" value={form.brRoundSeconds} min={15} max={120} onChange={(v) => setForm({ ...form, brRoundSeconds: v })} hint="Minimum 15 seconds." />
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Min players" value={form.brMinPlayers} min={2} max={100} onChange={(v) => setForm({ ...form, brMinPlayers: v })} />
              <NumberField label="Max players" value={form.brMaxPlayers} min={2} max={100} onChange={(v) => setForm({ ...form, brMaxPlayers: v })} />
            </div>
          </Section>
        )}

        {section === 'modes' && (
          <Section title="Duel & Daily" note="Casual race and daily habit">
            <NumberField label="Duel default seconds" value={form.duelDefaultSeconds} min={30} max={120} onChange={(v) => setForm({ ...form, duelDefaultSeconds: v })} hint="30, 60, or 120 seconds." />
            <Toggle label="Bot fallback in Duel" checked={form.duelBotFallback} onChange={(v) => setForm({ ...form, duelBotFallback: v })} />
            <NumberField label="Daily attempts" value={form.dailyAttempts} min={1} max={5} onChange={(v) => setForm({ ...form, dailyAttempts: v })} />
            <Select label="Daily category" value={form.dailyCategory} onChange={(v) => setForm({ ...form, dailyCategory: v as GameSettings['dailyCategory'] })} options={Object.entries(CATEGORY_LABELS)} />
          </Section>
        )}

        {section === 'practice' && (
          <Section title="Free play" note="The unranked practice loop">
            <NumberField label="Default seconds" value={form.practiceDefaultSeconds} min={15} max={300} onChange={(v) => setForm({ ...form, practiceDefaultSeconds: v })} hint="Used by /play/free-play." />
            <NumberField label="Default words" value={form.practiceDefaultWords} min={10} max={200} onChange={(v) => setForm({ ...form, practiceDefaultWords: v })} />
            <Toggle label="Allow custom text" checked={form.practiceCustomText} onChange={(v) => setForm({ ...form, practiceCustomText: v })} />
            <Toggle label="Enable code mode" checked={form.practiceCodeMode} onChange={(v) => setForm({ ...form, practiceCodeMode: v })} />
          </Section>
        )}

        {section === 'rooms' && (
          <Section title="Rooms" note="Public and private lobbies">
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Min players" value={form.roomMinPlayers} min={2} max={8} onChange={(v) => setForm({ ...form, roomMinPlayers: v })} />
              <NumberField label="Max players" value={form.roomMaxPlayers} min={2} max={8} onChange={(v) => setForm({ ...form, roomMaxPlayers: v })} />
            </div>
            <NumberField label="Rounds" value={form.roomRounds} min={1} max={10} onChange={(v) => setForm({ ...form, roomRounds: v })} />
            <Select label="Default visibility" value={form.roomDefaultVisibility} onChange={(v) => setForm({ ...form, roomDefaultVisibility: v as 'public' | 'private' })} options={[['public', 'Public'], ['private', 'Private']]} />
            <NumberField label="Private code length" value={form.roomCodeLength} min={4} max={6} onChange={(v) => setForm({ ...form, roomCodeLength: v })} />
            <NumberField label="Idle timeout (minutes)" value={form.roomIdleMinutes} min={5} max={240} onChange={(v) => setForm({ ...form, roomIdleMinutes: v })} />
          </Section>
        )}

        {section === 'access' && (
          <Section title="Access & auth" note="Who can enter, and how">
            <Toggle label="Google sign-in" checked={form.googleAuthEnabled} onChange={(v) => setForm({ ...form, googleAuthEnabled: v })} />
            <Toggle label="Email sign-up" checked={form.emailAuthEnabled} onChange={(v) => setForm({ ...form, emailAuthEnabled: v })} />
            <Toggle label="Require email verification" checked={form.requireEmailVerification} onChange={(v) => setForm({ ...form, requireEmailVerification: v })} />
            <Toggle label="Guest free play" checked={form.guestPracticeEnabled} onChange={(v) => setForm({ ...form, guestPracticeEnabled: v })} />
            <Toggle label="Guest casual duel" checked={form.guestDuelEnabled} onChange={(v) => setForm({ ...form, guestDuelEnabled: v })} />
          </Section>
        )}

        {section === 'economy' && (
          <Section title="Economy & maintenance" note="Soft rewards and platform pause">
            <NumberField label="Sparks per race" value={form.sparksPerRace} min={0} max={100} onChange={(v) => setForm({ ...form, sparksPerRace: v })} icon={<SparkIcon className="h-3.5 w-3.5 text-warm" />} />
            <NumberField label="Daily diamonds" value={form.dailyDiamonds} min={0} max={20} onChange={(v) => setForm({ ...form, dailyDiamonds: v })} icon={<DiamondIcon className="h-3.5 w-3.5 text-cold" />} />
            <Toggle label="Maintenance mode" checked={form.maintenanceMode} onChange={(v) => setForm({ ...form, maintenanceMode: v })} />
            <label className="block">
              <span className="text-xs font-semibold uppercase tracking-wider text-mute">Maintenance message</span>
              <textarea
                value={form.maintenanceMessage}
                onChange={(event) => setForm({ ...form, maintenanceMessage: event.target.value })}
                rows={3}
                className="mt-1.5 w-full resize-y rounded-lg border border-line bg-ink px-3 py-2 text-sm text-fg outline-none focus:border-warm/60"
              />
            </label>
          </Section>
        )}

        {section === 'flags' && (
          <Section title="Feature flags" note="Public surfaces and mode visibility">
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  ['arena', 'Battle Royale'],
                  ['rooms', 'Custom rooms'],
                  ['store', 'Store'],
                  ['ranked', 'Ranked BR'],
                  ['duel', 'Duel'],
                  ['daily', 'Daily Gauntlet'],
                  ['practice', 'Free play'],
                  ['tournaments', 'Tournaments'],
                  ['blog', 'Blog'],
                ] as const
              ).map(([key, label]) => (
                <Toggle
                  key={key}
                  label={label}
                  checked={form.flags[key]}
                  onChange={(v) => setForm({ ...form, flags: { ...form.flags, [key]: v } })}
                />
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-mute">
              Arena, rooms, duel, daily, free play, blog, and store flags are enforced for visitors.
              Ranked BR is reserved for a future mode and does not change live routes yet.
            </p>
            <SeasonReset />
          </Section>
        )}
      </div>
    </div>
  )
}

function UsersPane({
  users,
  filtered,
  query,
  setQuery,
  roleFilter,
  setRoleFilter,
  statusFilter,
  setStatusFilter,
  inviteEmail,
  setInviteEmail,
  inviteRole,
  setInviteRole,
  sendInvite,
  changeRole,
  toggleStatus,
  removeUser,
}: {
  users: AdminUser[]
  filtered: AdminUser[]
  query: string
  setQuery: (value: string) => void
  roleFilter: 'all' | UserRole
  setRoleFilter: (value: 'all' | UserRole) => void
  statusFilter: 'all' | UserStatus
  setStatusFilter: (value: 'all' | UserStatus) => void
  inviteEmail: string
  setInviteEmail: (value: string) => void
  inviteRole: UserRole
  setInviteRole: (value: UserRole) => void
  sendInvite: () => void
  changeRole: (user: AdminUser, role: UserRole) => void
  toggleStatus: (user: AdminUser) => void
  removeUser: (user: AdminUser) => void
}) {
  const [pendingRemove, setPendingRemove] = useState<AdminUser | null>(null)
  const [removing, setRemoving] = useState(false)
  const { page, setPage, pageSize, setPageSize, offset, reset } = useAdminPagination(filtered.length, 10)
  const visible = filtered.slice(offset, offset + pageSize)

  useEffect(() => {
    reset()
  }, [query, roleFilter, statusFilter, reset])

  const confirmRemove = async () => {
    if (!pendingRemove) return
    setRemoving(true)
    await removeUser(pendingRemove)
    setRemoving(false)
    setPendingRemove(null)
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Users} label="Total users" value={String(users.length)} note="Account directory" tone="warm" />
        <Metric icon={CheckCircle2} label="Active" value={String(users.filter((u) => u.status === 'active').length)} note="Can enter the arena" tone="ok" />
        <Metric icon={ShieldCheck} label="Pending" value={String(users.filter((u) => u.status === 'pending').length)} note="Email verification" tone="cold" />
        <Metric icon={Ban} label="Suspended" value={String(users.filter((u) => u.status === 'suspended').length)} note="Manual review" tone="err" />
      </div>

      <div className="rounded-xl border border-line bg-panel/70 p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row">
            <label className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, handle, or email…"
                data-admin-search
                className="h-10 w-full rounded-lg border border-line bg-ink px-9 text-sm text-fg outline-none placeholder:text-faint focus:border-warm/50"
              />
            </label>
            <select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value as 'all' | UserRole)}
              className="h-10 rounded-lg border border-line bg-ink px-3 text-sm text-dim outline-none focus:border-warm/50"
            >
              <option value="all">All roles</option>
              <option value="owner">Owner</option>
              <option value="admin">Admin</option>
              <option value="player">Player</option>
            </select>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as 'all' | UserStatus)}
              className="h-10 rounded-lg border border-line bg-ink px-3 text-sm text-dim outline-none focus:border-warm/50"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspended</option>
            </select>
            {(query || roleFilter !== 'all' || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setRoleFilter('all')
                  setStatusFilter('all')
                }}
                className="h-10 rounded-lg border border-line px-3 text-xs font-semibold text-mute transition-colors hover:text-fg"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              placeholder="email@example.com"
              className="h-10 rounded-lg border border-line bg-ink px-3 text-sm text-fg outline-none placeholder:text-faint focus:border-warm/50"
            />
            <select
              value={inviteRole}
              onChange={(event) => setInviteRole(event.target.value as UserRole)}
              className="h-10 rounded-lg border border-line bg-ink px-3 text-sm text-dim outline-none focus:border-warm/50"
            >
              <option value="player">Player</option>
              <option value="admin">Admin</option>
            </select>
            <button
              type="button"
              onClick={sendInvite}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-warm px-4 text-sm font-bold text-warm-ink"
            >
              <UserPlus className="h-4 w-4" /> Invite
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-mute">
          {filtered.length} of {users.length} accounts · page {page} · role changes and suspensions are logged.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-panel/70">
        <div className="hidden grid-cols-[minmax(180px,1.5fr)_100px_120px_110px_100px_80px] gap-3 border-b border-line px-4 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-mute md:grid">
          <span>User</span>
          <span>Role</span>
          <span>Status</span>
          <span>Provider</span>
          <span>Last seen</span>
          <span />
        </div>
        <div className="divide-y divide-line">
          {filtered.length === 0 && <p className="px-4 py-8 text-center text-sm text-mute">No users match these filters.</p>}
          {visible.map((user) => (
            <div key={user.id} className="grid gap-3 px-4 py-3 md:grid-cols-[minmax(180px,1.5fr)_100px_120px_110px_100px_80px] md:items-center">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-raise text-xs font-bold text-warm">
                  {user.flag === '—' ? '??' : user.flag}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{user.name}</p>
                  <p className="truncate text-xs text-mute">@{user.handle} · {user.email}</p>
                </div>
              </div>
              <div>
                <select
                  value={user.role}
                  disabled={user.role === 'owner'}
                  onChange={(event) => changeRole(user, event.target.value as UserRole)}
                  className="h-8 w-full rounded-md border border-line bg-ink px-2 text-xs text-dim outline-none focus:border-warm/50 disabled:opacity-50"
                >
                  {user.role === 'owner' && <option value="owner">Owner</option>}
                  <option value="admin">Admin</option>
                  <option value="player">Player</option>
                </select>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => toggleStatus(user)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-semibold ${
                    user.status === 'active'
                      ? 'border-ok/25 bg-ok/[0.07] text-ok'
                      : user.status === 'pending'
                        ? 'border-cold/25 bg-cold/[0.07] text-cold'
                        : 'border-err/25 bg-err/[0.07] text-err'
                  }`}
                  title={user.status === 'active' ? 'Suspend user' : 'Activate user'}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {user.status}
                </button>
              </div>
              <div className="text-xs capitalize text-mute">{user.provider}</div>
              <div className="text-xs text-mute">{relativeTime(user.lastSeen)}</div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setPendingRemove(user)}
                  className="rounded-md border border-line px-2 py-1 text-[10px] font-semibold text-mute transition-colors hover:border-err/40 hover:text-err"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
        <AdminPagination
          page={page}
          pageSize={pageSize}
          total={filtered.length}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size)
            setPage(1)
          }}
          label="accounts"
        />
      </div>

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title="Remove user?"
        description={
          pendingRemove
            ? `@${pendingRemove.handle} will lose access immediately. This cannot be undone.`
            : undefined
        }
        confirmLabel={removing ? 'Removing…' : 'Remove user'}
        tone="danger"
        busy={removing}
        onClose={() => setPendingRemove(null)}
        onConfirm={() => void confirmRemove()}
      />
    </div>
  )
}

function RoomsPane({ rooms, closeRoom, settings }: { rooms: Room[]; closeRoom: (room: Room) => void; settings: GameSettings }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | Room['status']>('all')
  const [pendingClose, setPendingClose] = useState<Room | null>(null)
  const [closing, setClosing] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rooms
      .filter((room) => status === 'all' || room.status === status)
      .filter(
        (room) =>
          !needle ||
          room.roomCode.toLowerCase().includes(needle) ||
          room.hostHandle.toLowerCase().includes(needle) ||
          room.players.some((player) => player.handle.toLowerCase().includes(needle)),
      )
      .sort((a, b) => {
        if (a.status === 'live' && b.status !== 'live') return -1
        if (b.status === 'live' && a.status !== 'live') return 1
        return b.createdAt - a.createdAt
      })
  }, [rooms, query, status])
  const { page, setPage, pageSize, setPageSize, offset, reset } = useAdminPagination(filtered.length, 9)
  const visible = filtered.slice(offset, offset + pageSize)

  useEffect(() => {
    reset()
  }, [query, status, reset])

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(code)
      window.setTimeout(() => setCopied((value) => (value === code ? null : value)), 1600)
    } catch {
      setCopied(null)
    }
  }

  const confirmClose = async () => {
    if (!pendingClose) return
    setClosing(true)
    await closeRoom(pendingClose)
    setClosing(false)
    setPendingClose(null)
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={DoorOpen} label="Total rooms" value={String(rooms.length)} note="All rooms" tone="cold" />
        <Metric icon={CircleDot} label="Live" value={String(rooms.filter((r) => r.status === 'live').length)} note="In progress" tone="ok" />
        <Metric icon={Users} label="Capacity" value={`${settings.roomMinPlayers}–${settings.roomMaxPlayers}`} note="Players per room" tone="warm" />
        <Metric icon={ShieldCheck} label="Private codes" value={`${settings.roomCodeLength} chars`} note="Host-only" tone="warm" />
      </div>

      <div className="rounded-xl border border-line bg-panel/70 p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search room code, host, or player…"
              data-admin-search
              className="h-10 w-full rounded-lg border border-line bg-ink px-9 text-sm text-fg outline-none placeholder:text-faint focus:border-warm/50"
            />
          </label>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as 'all' | Room['status'])}
            className="h-10 rounded-lg border border-line bg-ink px-3 text-sm text-dim outline-none focus:border-warm/50"
          >
            <option value="all">All statuses</option>
            <option value="waiting">Waiting</option>
            <option value="live">Live</option>
            <option value="finished">Finished</option>
          </select>
          {(query || status !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setStatus('all')
              }}
              className="h-10 rounded-lg border border-line px-3 text-xs font-semibold text-mute transition-colors hover:text-fg"
            >
              Clear
            </button>
          )}
        </div>
        <p className="mt-3 text-xs text-mute">
          {filtered.length} of {rooms.length} rooms · live rooms first, newest next.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.length === 0 && (
          <p className="rounded-xl border border-line bg-panel/60 p-5 text-sm text-mute md:col-span-2 xl:col-span-3">
            {rooms.length === 0 ? 'No rooms yet.' : 'No rooms match these filters.'}
          </p>
        )}
        {visible.map((room) => (
          <div key={room.roomCode} className="rounded-xl border border-line bg-panel/70 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-mono text-lg font-bold tracking-wider">{room.roomCode}</p>
                  <button
                    type="button"
                    onClick={() => void copyCode(room.roomCode)}
                    aria-label={`Copy room code ${room.roomCode}`}
                    title={copied === room.roomCode ? 'Copied' : 'Copy room code'}
                    className="grid h-7 w-7 place-items-center rounded-md border border-line text-mute transition-colors hover:text-fg"
                  >
                    {copied === room.roomCode ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <p className="mt-0.5 truncate text-xs text-mute">Host {room.hostHandle} · {relativeTime(room.createdAt)}</p>
              </div>
              <span className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-wider ${room.status === 'live' ? 'border-ok/25 bg-ok/[0.07] text-ok' : room.status === 'finished' ? 'border-line text-mute' : 'border-cold/25 bg-cold/[0.07] text-cold'}`}>
                {room.status}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs text-mute">
              <span className="rounded-md bg-raise px-2 py-1">{room.players.length}/{room.maxPlayers} players</span>
              <span className="rounded-md bg-raise px-2 py-1">{room.rounds} rounds</span>
              <span className="rounded-md bg-raise px-2 py-1">{room.visibility}</span>
              <span className="rounded-md bg-raise px-2 py-1">{room.category}</span>
            </div>
            {room.players.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {room.players.slice(0, 6).map((player) => (
                  <span key={player.handle} className="rounded-full border border-line bg-ink/40 px-2 py-1 text-[10px] text-mute">
                    {player.flag} @{player.handle}
                  </span>
                ))}
                {room.players.length > 6 && (
                  <span className="rounded-full border border-line bg-ink/40 px-2 py-1 text-[10px] text-mute">
                    +{room.players.length - 6} more
                  </span>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => setPendingClose(room)}
              disabled={room.status === 'finished'}
              className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-mute transition-colors hover:border-err/40 hover:text-err disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Ban className="h-3.5 w-3.5" /> Close room
            </button>
          </div>
        ))}
      </div>

      {filtered.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-line bg-panel/70">
          <AdminPagination
            page={page}
            pageSize={pageSize}
            total={filtered.length}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
            label="rooms"
          />
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingClose)}
        title="Close room?"
        description={
          pendingClose
            ? `Room ${pendingClose.roomCode} will stop accepting players and any active round will end.`
            : undefined
        }
        confirmLabel={closing ? 'Closing…' : 'Close room'}
        tone="danger"
        busy={closing}
        onClose={() => setPendingClose(null)}
        onConfirm={() => void confirmClose()}
      />
    </div>
  )
}

const TEXT_LANGS: { value: string; label: string }[] = [
  { value: 'en', label: 'English' },
  { value: 'ar', label: 'Arabic' },
  { value: 'fr', label: 'French' },
  { value: 'es', label: 'Spanish' },
  { value: 'arabizi', label: 'Arabizi' },
  { value: 'zgh', label: 'Tamazight' },
]

const TEXT_CATEGORIES = ['common', 'prose', 'code', 'science', 'history', 'quotes'] as const
const TEXT_STATUSES = ['draft', 'review', 'published'] as const

function blankText(): AdminTextInput {
  return {
    id: null,
    slug: '',
    lang: 'en',
    dir: 'ltr',
    title: '',
    category: 'common',
    difficulty: 2,
    content: '',
    status: 'draft',
    tags: [],
    summary: null,
    author: null,
    license: 'original',
    sourceName: null,
    sourceUrl: null,
  }
}

function textDraft(row: AdminText): AdminTextInput {
  return {
    id: row.id,
    slug: row.slug,
    lang: row.lang,
    dir: row.dir,
    title: row.title,
    category: row.category,
    difficulty: row.difficulty,
    content: row.content,
    status: row.status,
    tags: row.tags,
    summary: row.summary,
    author: row.author,
    license: row.license,
    sourceName: row.sourceName,
    sourceUrl: row.sourceUrl,
  }
}

function BlogPane({ form, setForm }: { form: GameSettings; setForm: (settings: GameSettings) => void }) {
  const [blogSearch, setBlogSearch] = useState('')
  const blogFiltered = useMemo(() => {
    const needle = blogSearch.trim().toLowerCase()
    return BLOG_POSTS.filter(
      (post) =>
        !needle ||
        post.title.toLowerCase().includes(needle) ||
        post.slug.toLowerCase().includes(needle) ||
        post.category.toLowerCase().includes(needle),
    )
  }, [blogSearch])
  const {
    page: blogPage,
    setPage: setBlogPage,
    pageSize: blogPageSize,
    setPageSize: setBlogPageSize,
    offset: blogOffset,
    reset: resetBlogPage,
  } = useAdminPagination(blogFiltered.length, 8)
  const visibleBlogPosts = blogFiltered.slice(blogOffset, blogOffset + blogPageSize)

  useEffect(() => {
    resetBlogPage()
  }, [blogSearch, resetBlogPage])

  return (
    <div className="mt-6">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="rounded-xl border border-line bg-panel/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Blog & field notes</h2>
              <p className="mt-0.5 text-xs text-mute">
                {BLOG_POSTS.length} statically generated articles with per-slug SEO metadata.
              </p>
            </div>
            <Link href="/blog" className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-mute hover:text-fg">
              Open blog <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <label className="relative mt-4 block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mute" />
            <input
              value={blogSearch}
              onChange={(event) => setBlogSearch(event.target.value)}
              placeholder="Search blog title, slug, or category"
              data-admin-search
              className="h-9 w-full rounded-lg border border-line bg-ink/60 pl-8 pr-3 text-sm outline-none focus:border-warm/60"
            />
          </label>
          <div className="mt-3 divide-y divide-line">
            {visibleBlogPosts.map((post) => (
              <div key={post.slug} className="flex items-center gap-3 py-3">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-raise text-warm">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{post.title}</p>
                  <p className="truncate text-xs text-mute">{post.category} · {post.readingTime} min read · /blog/{post.slug}</p>
                </div>
                <span className="hidden rounded-full border border-ok/20 bg-ok/[0.06] px-2 py-1 text-[10px] font-semibold text-ok sm:inline-flex">Published</span>
                <Link
                  href={`/blog/${post.slug}`}
                  aria-label={`Open ${post.title}`}
                  title="Open article"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-mute hover:text-fg"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
            {visibleBlogPosts.length === 0 && (
              <p className="py-8 text-center text-xs text-mute">No articles match that search.</p>
            )}
          </div>
          <AdminPagination
            page={blogPage}
            pageSize={blogPageSize}
            total={blogFiltered.length}
            onPageChange={setBlogPage}
            onPageSizeChange={(size) => {
              setBlogPageSize(size)
              setBlogPage(1)
            }}
            label="articles"
          />
        </div>

        <div className="space-y-4">
          <Section title="Publishing" note="Visibility controls">
            <Toggle label="Blog enabled" checked={form.flags.blog} onChange={(v) => setForm({ ...form, flags: { ...form.flags, blog: v }, blogEnabled: v })} />
            <p className="text-xs leading-relaxed text-mute">
              Blog routes are statically generated, so this flag controls navigation while the text corpus is fully
              server-backed.
            </p>
          </Section>
          <Panel title="SEO checklist" note="Built in">
            <ul className="space-y-2 text-xs text-mute">
              {['Unique title and meta description', 'Canonical URL per slug', 'Article + Blog JSON-LD', 'Sitemap and robots.txt', 'Open Graph and Twitter cards'].map((item) => (
                <li key={item} className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-ok" /> {item}</li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

    </div>
  )
}

function TextCorpusPane() {
  const [rows, setRows] = useState<AdminText[]>([])
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [draft, setDraft] = useState<AdminTextInput | null>(null)
  const [tagText, setTagText] = useState('')
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<AdminText | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null)
  const requestRef = useRef(0)
  const {
    page: textPage,
    setPage: setTextPage,
    pageSize: textPageSize,
    setPageSize: setTextPageSize,
    offset: textOffset,
    reset: resetTextPage,
  } = useAdminPagination(total, 25)
  const load = useCallback(async () => {
    const requestId = ++requestRef.current
    setLoading(true)
    const result = await fetchAdminTexts(search, status, textPageSize, textOffset)
    if (requestId !== requestRef.current) return
    setLoading(false)
    if (!result) {
      setError('Could not load the text corpus. Is the admin migration applied?')
      return
    }
    setRows(result.rows)
    setTotal(result.total)
  }, [search, status, textPageSize, textOffset])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 250)
    return () => window.clearTimeout(timer)
  }, [load])

  useEffect(() => {
    resetTextPage()
  }, [search, status, resetTextPage])

  const startNew = () => {
    setDraft(blankText())
    setTagText('')
    setError(null)
    setNotice(null)
  }

  const startEdit = (row: AdminText) => {
    setDraft(textDraft(row))
    setTagText(row.tags.join(', '))
    setError(null)
    setNotice(null)
  }

  const startDuplicate = (row: AdminText) => {
    setDraft({
      ...textDraft(row),
      id: null,
      title: `${row.title} (copy)`,
      slug: `${row.slug}-copy`.slice(0, 80),
      status: 'draft',
    })
    setTagText(row.tags.join(', '))
    setError(null)
    setNotice(null)
  }

  const copySlug = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(slug)
      setCopiedSlug(slug)
      window.setTimeout(() => setCopiedSlug((value) => (value === slug ? null : value)), 1600)
    } catch {
      setCopiedSlug(null)
    }
  }

  const patch = (values: Partial<AdminTextInput>) => {
    setDraft((current) => (current ? { ...current, ...values } : current))
  }

  const save = async () => {
    if (!draft) return
    setSaving(true)
    setError(null)
    setNotice(null)
    const tags = tagText
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
    const result = await saveAdminText({ ...draft, tags })
    setSaving(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setDraft(null)
    setTagText('')
    setNotice(draft.id ? 'Text updated.' : 'Text created.')
    if (draft.id) {
      await load()
    } else if (textPage === 1) {
      await load()
    } else {
      setTextPage(1)
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setError(null)
    setNotice(null)
    const result = await deleteAdminText(pendingDelete.id)
    setDeleting(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setNotice('Text deleted.')
    setPendingDelete(null)
    if (rows.length === 1 && textPage > 1) {
      setTextPage(textPage - 1)
    } else {
      await load()
    }
  }

  const field =
    'mt-1 w-full rounded-lg border border-line bg-ink/60 px-3 py-2 text-sm text-fg outline-none focus:border-warm/60'

  return (
    <div className="mt-6 space-y-5">
      <section className="overflow-hidden rounded-xl border border-line bg-panel/70">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
          <div>
            <h2 className="text-lg font-bold">Text corpus</h2>
            <p className="mt-0.5 text-xs text-mute">
              {total} texts · owner-reviewed content used by every game mode.
            </p>
          </div>
          {!draft && (
            <button
              type="button"
              onClick={startNew}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-warm px-3 text-xs font-bold text-warm-ink"
            >
              <Plus className="h-3.5 w-3.5" /> New text
            </button>
          )}
        </div>

        {draft ? (
          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold">{draft.id ? 'Edit text' : 'New text'}</h3>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-mute hover:text-fg"
              >
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-dim">
                Title
                <input
                  value={draft.title}
                  onChange={(event) => patch({ title: event.target.value })}
                  maxLength={120}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Slug
                <input
                  value={draft.slug}
                  onChange={(event) => patch({ slug: event.target.value })}
                  placeholder="lowercase-words"
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Language
                <select
                  value={draft.lang}
                  onChange={(event) => {
                    const lang = event.target.value
                    patch({ lang, dir: lang === 'ar' ? 'rtl' : draft.dir })
                  }}
                  className={field}
                >
                  {TEXT_LANGS.map((lang) => (
                    <option key={lang.value} value={lang.value}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-dim">
                Direction
                <select
                  value={draft.dir}
                  onChange={(event) => patch({ dir: event.target.value as 'ltr' | 'rtl' })}
                  className={field}
                >
                  <option value="ltr">LTR</option>
                  <option value="rtl">RTL</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-dim">
                Category
                <select
                  value={draft.category}
                  onChange={(event) => patch({ category: event.target.value })}
                  className={field}
                >
                  {TEXT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-dim">
                Difficulty
                <select
                  value={draft.difficulty}
                  onChange={(event) => patch({ difficulty: Number(event.target.value) })}
                  className={field}
                >
                  {[1, 2, 3, 4, 5].map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-dim">
                Status
                <select
                  value={draft.status}
                  onChange={(event) => patch({ status: event.target.value as AdminTextInput['status'] })}
                  className={field}
                >
                  {TEXT_STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-dim">
                Tags
                <input
                  value={tagText}
                  onChange={(event) => setTagText(event.target.value)}
                  placeholder="drill, home row"
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim sm:col-span-2">
                Content
                <textarea
                  value={draft.content}
                  onChange={(event) => patch({ content: event.target.value })}
                  rows={7}
                  maxLength={5000}
                  className={`${field} min-h-36 resize-y font-mono text-xs leading-relaxed`}
                />
                <span className="mt-1 block text-right text-[10px] text-mute">{draft.content.length}/5000</span>
              </label>
              <label className="text-xs font-semibold text-dim sm:col-span-2">
                Summary
                <textarea
                  value={draft.summary ?? ''}
                  onChange={(event) => patch({ summary: event.target.value || null })}
                  rows={2}
                  maxLength={500}
                  className={`${field} resize-y`}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Author
                <input
                  value={draft.author ?? ''}
                  onChange={(event) => patch({ author: event.target.value || null })}
                  maxLength={120}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                License
                <input
                  value={draft.license}
                  onChange={(event) => patch({ license: event.target.value })}
                  maxLength={60}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Source name
                <input
                  value={draft.sourceName ?? ''}
                  onChange={(event) => patch({ sourceName: event.target.value || null })}
                  className={field}
                />
              </label>
              <label className="text-xs font-semibold text-dim">
                Source URL
                <input
                  value={draft.sourceUrl ?? ''}
                  onChange={(event) => patch({ sourceUrl: event.target.value || null })}
                  placeholder="https://"
                  className={field}
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-warm px-3 text-xs font-bold text-warm-ink disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                {draft.id ? 'Save changes' : 'Create text'}
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="inline-flex h-9 items-center rounded-lg border border-line px-3 text-xs font-semibold text-mute hover:text-fg"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3">
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mute" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search title, slug, or content"
                  data-admin-search
                  className="h-9 w-full rounded-lg border border-line bg-ink/60 pl-8 pr-3 text-sm outline-none focus:border-warm/60"
                />
              </div>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="h-9 rounded-lg border border-line bg-ink/60 px-3 text-sm outline-none focus:border-warm/60"
              >
                <option value="">All statuses</option>
                {TEXT_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>

            <div className="divide-y divide-line/60">
              {loading && rows.length === 0 ? (
                <div className="flex items-center justify-center gap-2 px-5 py-10 text-xs text-mute">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading texts…
                </div>
              ) : rows.length === 0 ? (
                <p className="px-5 py-10 text-center text-xs text-mute">No texts match that filter.</p>
              ) : (
                rows.map((row) => (
                  <div key={row.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{row.title}</p>
                      <p className="truncate text-[11px] text-mute">
                        /{row.slug} · {row.lang} · {row.category} · {row.chars} chars
                        {row.dailyUses > 0 && ` · ${row.dailyUses} daily uses`}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        row.status === 'published'
                          ? 'border-ok/30 bg-ok/[0.08] text-ok'
                          : row.status === 'review'
                            ? 'border-warm/30 bg-warm/[0.08] text-warm'
                            : 'border-line text-mute'
                      }`}
                    >
                      {row.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copySlug(row.slug)}
                      aria-label={`Copy slug ${row.slug}`}
                      title={copiedSlug === row.slug ? 'Copied' : 'Copy slug'}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute hover:text-fg"
                    >
                      {copiedSlug === row.slug ? <Check className="h-3.5 w-3.5 text-ok" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => startDuplicate(row)}
                      aria-label={`Duplicate ${row.title}`}
                      title="Duplicate as draft"
                      className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute hover:text-fg"
                    >
                      <Files className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(row)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-semibold text-dim hover:text-fg"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(row)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-semibold text-mute hover:border-err/40 hover:text-err"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                ))
              )}
            </div>
            <AdminPagination
              page={textPage}
              pageSize={textPageSize}
              total={total}
              onPageChange={setTextPage}
              onPageSizeChange={(size) => {
                setTextPageSize(size)
                setTextPage(1)
              }}
              label="texts"
            />
          </>
        )}

        {notice && <p className="border-t border-line px-5 py-2 text-xs font-semibold text-ok">{notice}</p>}
        {error && <p className="border-t border-line px-5 py-2 text-xs font-semibold text-err">{error}</p>}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete text?"
        description={
          pendingDelete
            ? `“${pendingDelete.title}” will be removed from the game. This cannot be undone.`
            : undefined
        }
        confirmLabel={deleting ? 'Deleting…' : 'Delete text'}
        tone="danger"
        busy={deleting}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}

function ProfilePane({ profile }: { profile: SessionUser }) {
  const joined = new Date(profile.createdAt).toLocaleDateString('en', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
  const role = roleLabel(profile.role)

  return (
    <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,0.75fr)]">
      <section className="overflow-hidden rounded-xl border border-line bg-panel/70">
        <div className="border-b border-line bg-linear-to-br from-warm/[0.08] to-transparent p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-warm text-xl font-black text-warm-ink">
              {initials(profile.name)}
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-warm/30 bg-warm/[0.07] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-warm">
                <ShieldCheck className="h-3.5 w-3.5" />
                {profile.role}
              </span>
              <h2 className="mt-2 truncate text-2xl font-black tracking-tight">{profile.name}</h2>
              <p className="mt-1 truncate text-sm text-mute">@{profile.handle} · {profile.email}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href={`/profile/${encodeURIComponent(profile.handle)}`}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-dim transition-colors hover:text-fg"
            >
              View public profile <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/play"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-warm px-3 text-xs font-bold text-warm-ink"
            >
              Back to game <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-3 sm:p-6">
          <ProfileFact icon={ShieldCheck} label="Role" value={role} />
          <ProfileFact icon={CalendarDays} label="Joined" value={joined} />
          <ProfileFact icon={Mail} label="Sign-in" value={profile.provider === 'google' ? 'Google' : 'Email'} />
        </div>
      </section>

      <div className="space-y-4">
        <Panel title="Account details" note="Read-only">
          <div className="divide-y divide-line text-sm">
            <ProfileRow label="Display name" value={profile.name} />
            <ProfileRow label="Handle" value={`@${profile.handle}`} />
            <ProfileRow label="Email" value={profile.email} />
            <ProfileRow label="Provider" value={profile.provider === 'google' ? 'Google OAuth' : 'Email password'} />
          </div>
        </Panel>

        <Panel title="Console access" note="Owner permissions">
          <ul className="space-y-2 text-xs leading-relaxed text-mute">
            {['Manage users and roles', 'Edit every game default and flag', 'Review rooms and content', 'Read the full audit log'].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-ok" /> {item}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  )
}

function ProfileFact({ icon: Icon, label, value }: { icon: typeof ShieldCheck; label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-ink/30 p-3">
      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-mute">
        <Icon className="h-3.5 w-3.5 text-warm" />
        {label}
      </span>
      <p className="mt-2 truncate text-sm font-semibold text-fg">{value}</p>
    </div>
  )
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <span className="text-xs text-mute">{label}</span>
      <span className="min-w-0 truncate text-right text-xs font-medium text-dim">{value}</span>
    </div>
  )
}

function roleLabel(role: SessionUser['role']) {
  if (role === 'owner') return 'Owner · full access'
  if (role === 'admin') return 'Admin · console access'
  return 'Player'
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'KS'
  )
}

function AuditPane({ activity }: { activity: (AdminLog | UserEvent)[] }) {
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<'all' | 'settings' | 'user'>('all')
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return activity.filter((event) => {
      const isUser = 'action' in event
      if (kind === 'settings' && isUser) return false
      if (kind === 'user' && !isUser) return false
      if (!needle) return true
      const haystack = isUser
        ? `${event.actor} ${event.target} ${event.action} ${event.detail}`
        : 'game settings updated owner saved a new settings snapshot'
      return haystack.toLowerCase().includes(needle)
    })
  }, [activity, kind, query])
  const { page, setPage, pageSize, setPageSize, offset, reset } = useAdminPagination(filtered.length, 12)
  const visible = filtered.slice(offset, offset + pageSize)

  useEffect(() => {
    reset()
  }, [query, kind, reset])

  return (
    <div className="mt-6 overflow-hidden rounded-xl border border-line bg-panel/70">
      <div className="border-b border-line px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Audit log</h2>
            <p className="mt-0.5 text-xs text-mute">
              {filtered.length} of {activity.length} events · newest first.
            </p>
          </div>
          {(query || kind !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setKind('all')
              }}
              className="h-9 rounded-lg border border-line px-3 text-xs font-semibold text-mute transition-colors hover:text-fg"
            >
              Clear filters
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-mute" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search actor, target, action, or detail…"
              data-admin-search
              className="h-9 w-full rounded-lg border border-line bg-ink/60 pl-8 pr-3 text-sm text-fg outline-none placeholder:text-faint focus:border-warm/60"
            />
          </label>
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as 'all' | 'settings' | 'user')}
            className="h-9 rounded-lg border border-line bg-ink/60 px-3 text-sm text-dim outline-none focus:border-warm/60"
          >
            <option value="all">All event types</option>
            <option value="user">User & room actions</option>
            <option value="settings">Settings changes</option>
          </select>
        </div>
      </div>
      {visible.length === 0 ? (
        <p className="px-5 py-8 text-sm text-mute">
          {activity.length === 0 ? 'No activity yet.' : 'No events match these filters.'}
        </p>
      ) : (
        <div className="divide-y divide-line">
          {visible.map((event) => (
            <div key={event.id} className="flex items-start gap-3 px-5 py-3">
              <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-raise text-mute">
                {'action' in event ? <Activity className="h-4 w-4" /> : <SlidersHorizontal className="h-4 w-4" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {'action' in event ? event.action : 'Game settings updated'}
                </p>
                <p className="mt-0.5 break-words text-xs text-mute">
                  {'action' in event ? `${event.actor} → ${event.target} · ${event.detail}` : 'Owner saved a new settings snapshot'}
                </p>
              </div>
              <span className="hidden shrink-0 font-mono text-[11px] text-mute sm:block">{new Date(event.at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
      <AdminPagination
        page={page}
        pageSize={pageSize}
        total={filtered.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size)
          setPage(1)
        }}
        label="events"
      />
    </div>
  )
}

function Metric({
  icon: Icon,
  label,
  value,
  note,
  tone,
}: {
  icon: typeof Users
  label: string
  value: string
  note: string
  tone: 'warm' | 'cold' | 'ok' | 'err'
}) {
  const color = {
    warm: 'text-warm bg-warm/10 border-warm/20',
    cold: 'text-cold bg-cold/10 border-cold/20',
    ok: 'text-ok bg-ok/10 border-ok/20',
    err: 'text-err bg-err/10 border-err/20',
  }[tone]
  return (
    <div className="rounded-xl border border-line bg-panel/70 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-mute">{label}</p>
          <p className="mt-2 text-2xl font-black tracking-tight">{value}</p>
          <p className="mt-0.5 text-xs text-mute">{note}</p>
        </div>
        <span className={`grid h-9 w-9 place-items-center rounded-lg border ${color}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
    </div>
  )
}

function Panel({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-panel/70 p-5">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-bold tracking-tight">{title}</h2>
          <p className="mt-0.5 text-xs text-mute">{note}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function StatusRow({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-mute">{label}</span>
      <span className={`inline-flex items-center gap-1.5 font-semibold ${ok ? 'text-ok' : 'text-err'}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {value}
      </span>
    </div>
  )
}

function QuickAction({ icon: Icon, label, onClick }: { icon: typeof Users; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded-lg border border-line bg-ink/30 px-3 py-2.5 text-sm font-semibold text-dim transition-colors hover:border-warm/40 hover:text-warm"
    >
      <Icon className="h-4 w-4" />
      {label}
      <ChevronRight className="ml-auto h-3.5 w-3.5" />
    </button>
  )
}

function SeasonReset() {
  const [busy, setBusy] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reset = async () => {
    setConfirmOpen(false)
    setBusy(true)
    setError(null)
    setResult(null)
    const next = await resetArenaSeason()
    setBusy(false)
    if (!next.ok) {
      setError(next.error ?? 'Could not reset the season.')
      return
    }
    setResult(
      `Season ${next.season ?? '—'} started. ${next.snapshotCount} players snapshotted, ${next.payoutCount} paid (${next.payoutSparks} sparks, ${next.payoutDiamonds} diamonds), RP reset.`,
    )
  }

  return (
    <div className="mt-5 rounded-xl border border-line bg-panel/60 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold">Arena season</p>
          <p className="mt-1 text-xs leading-relaxed text-mute">
            Snapshot current RP to the season archive, reset every player to 0, and start the next
            season. This cannot be undone.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          disabled={busy}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-err/40 bg-err/10 px-3 text-sm font-semibold text-err transition-colors hover:bg-err/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-4 w-4" />
          {busy ? 'Resetting…' : 'Reset season'}
        </button>
      </div>
      {error && <p className="mt-3 text-xs text-err">{error}</p>}
      {result && <p className="mt-3 text-xs text-ok">{result}</p>}

      <ConfirmDialog
        open={confirmOpen}
        title="Reset arena season?"
        description="Every player's RP is snapshotted and reset to 0, prizes are paid, and the next season starts. This cannot be undone."
        confirmLabel={busy ? 'Resetting…' : 'Reset season'}
        tone="danger"
        busy={busy}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void reset()}
      />
    </div>
  )
}

function Section({ title, note, children, className = '' }: { title: string; note: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-panel/70 p-5 ${className}`}>
      <div className="mb-4">
        <h2 className="text-lg font-bold tracking-tight">{title}</h2>
        <p className="mt-0.5 text-xs text-mute">{note}</p>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

function NumberField({ label, value, min, max, hint, icon, onChange }: { label: string; value: number; min: number; max: number; hint?: string; icon?: React.ReactNode; onChange: (value: number) => void }) {
  return (
    <label className="block">
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-mute">
        {icon}
        {label}
      </span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(Number(event.target.value))}
        className="tabular mt-1.5 w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm text-fg outline-none focus:border-warm/60"
      />
      {hint && <span className="mt-1 block text-[11px] text-mute">{hint}</span>}
    </label>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-line bg-ink/40 px-3 py-2.5">
      <span className="text-sm text-dim">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-[var(--color-warm)]"
      />
    </label>
  )
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wider text-mute">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1.5 w-full rounded-lg border border-line bg-ink px-3 py-2 text-sm text-fg outline-none focus:border-warm/60"
      >
        {options.map(([key, label]) => (
          <option key={key} value={key}>{label}</option>
        ))}
      </select>
    </label>
  )
}

function relativeTime(at: number) {
  const diff = Math.max(0, Date.now() - at)
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return new Date(at).toLocaleDateString()
}

function validate(settings: GameSettings): string[] {
  const errors: string[] = []
  if (settings.brDefaultPlayers < 2 || settings.brDefaultPlayers > 100) errors.push('Battle Royale total players must be between 2 and 100.')
  if (settings.brDefaultPlayers < settings.brMinPlayers || settings.brDefaultPlayers > settings.brMaxPlayers) errors.push('BR default players must sit inside the min/max range.')
  if (settings.brMinPlayers < 2 || settings.brMaxPlayers > 100 || settings.brMinPlayers > settings.brMaxPlayers) errors.push('BR min/max must be valid (2–100).')
  if (settings.brRounds < 1 || settings.brRounds > 10) errors.push('BR rounds must be 1–10.')
  if (settings.brRoundSeconds < 15 || settings.brRoundSeconds > 120) errors.push('BR round seconds must be 15–120.')
  if (settings.duelDefaultSeconds < 30 || settings.duelDefaultSeconds > 120) errors.push('Duel seconds must be 30–120.')
  if (settings.dailyAttempts < 1 || settings.dailyAttempts > 5) errors.push('Daily attempts must be 1–5.')
  if (settings.roomMinPlayers < 2 || settings.roomMaxPlayers > 8 || settings.roomMinPlayers > settings.roomMaxPlayers) errors.push('Room players must be valid (2–8).')
  if (settings.roomRounds < 1 || settings.roomRounds > 10) errors.push('Room rounds must be 1–10.')
  if (settings.roomCodeLength < 4 || settings.roomCodeLength > 6) errors.push('Private code length must be 4–6.')
  if (settings.practiceDefaultSeconds < 15 || settings.practiceDefaultSeconds > 300) errors.push('Practice seconds must be 15–300.')
  if (settings.practiceDefaultWords < 10 || settings.practiceDefaultWords > 200) errors.push('Practice word count must be 10–200.')
  return errors
}
