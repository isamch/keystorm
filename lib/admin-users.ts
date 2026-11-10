'use client'

export type UserRole = 'owner' | 'admin' | 'player'
export type UserStatus = 'active' | 'pending' | 'suspended'
export type UserProvider = 'google' | 'email'

export type AdminUser = {
  id: string
  name: string
  handle: string
  email: string
  provider: UserProvider
  role: UserRole
  status: UserStatus
  joinedAt: number
  lastSeen: number
  races: number
  wpm: number
  country: string
  flag: string
}

export type UserEvent = {
  id: string
  actor: string
  target: string
  action: string
  detail: string
  at: number
}

const USERS_KEY = 'keystorm:admin-users:v2'
const USER_LOG_KEY = 'keystorm:admin-user-log:v1'

const day = 86_400_000
const hour = 3_600_000

function seedUsers(): AdminUser[] {
  const now = Date.now()
  return [
    {
      id: 'usr_owner',
      name: 'Isam B.',
      handle: 'isam',
      email: 'isam@keystorm.gg',
      provider: 'google',
      role: 'owner',
      status: 'active',
      joinedAt: now - 84 * day,
      lastSeen: now - 8 * 60_000,
      races: 412,
      wpm: 118,
      country: 'Morocco',
      flag: 'MA',
    },
    {
      id: 'usr_sara',
      name: 'Sara T.',
      handle: 'sara.typs',
      email: 'sara@example.com',
      provider: 'google',
      role: 'player',
      status: 'active',
      joinedAt: now - 61 * day,
      lastSeen: now - 22 * 60_000,
      races: 2_210,
      wpm: 219,
      country: 'Egypt',
      flag: 'EG',
    },
    {
      id: 'usr_amine',
      name: 'Amine K.',
      handle: 'amine.k',
      email: 'amine@example.com',
      provider: 'email',
      role: 'player',
      status: 'active',
      joinedAt: now - 48 * day,
      lastSeen: now - 41 * 60_000,
      races: 884,
      wpm: 96,
      country: 'Morocco',
      flag: 'MA',
    },
    {
      id: 'usr_nour',
      name: 'Nour A.',
      handle: 'nour',
      email: 'nour@example.com',
      provider: 'google',
      role: 'player',
      status: 'active',
      joinedAt: now - 39 * day,
      lastSeen: now - 2 * hour,
      races: 611,
      wpm: 192,
      country: 'Jordan',
      flag: 'JO',
    },
    {
      id: 'usr_yassir',
      name: 'Yassir M.',
      handle: 'yassir',
      email: 'yassir@example.com',
      provider: 'email',
      role: 'player',
      status: 'pending',
      joinedAt: now - 2 * day,
      lastSeen: now - 2 * day,
      races: 0,
      wpm: 0,
      country: 'Morocco',
      flag: 'MA',
    },
    {
      id: 'usr_salma',
      name: 'Salma R.',
      handle: 'salma',
      email: 'salma@example.com',
      provider: 'email',
      role: 'player',
      status: 'suspended',
      joinedAt: now - 30 * day,
      lastSeen: now - 9 * day,
      races: 307,
      wpm: 82,
      country: 'Morocco',
      flag: 'MA',
    },
    {
      id: 'usr_chloe',
      name: 'Chloe P.',
      handle: 'chloe',
      email: 'chloe@example.com',
      provider: 'google',
      role: 'player',
      status: 'active',
      joinedAt: now - 74 * day,
      lastSeen: now - 3 * hour,
      races: 1_488,
      wpm: 211,
      country: 'France',
      flag: 'FR',
    },
    {
      id: 'usr_omar',
      name: 'Omar T.',
      handle: 'omar_t',
      email: 'omar@example.com',
      provider: 'email',
      role: 'player',
      status: 'active',
      joinedAt: now - 22 * day,
      lastSeen: now - 6 * hour,
      races: 352,
      wpm: 88,
      country: 'Egypt',
      flag: 'EG',
    },
    {
      id: 'usr_khalil',
      name: 'Khalil B.',
      handle: 'khalil',
      email: 'khalil@example.com',
      provider: 'google',
      role: 'player',
      status: 'active',
      joinedAt: now - 18 * day,
      lastSeen: now - 13 * hour,
      races: 214,
      wpm: 84,
      country: 'Morocco',
      flag: 'MA',
    },
    {
      id: 'usr_lina',
      name: 'Lina S.',
      handle: 'lina',
      email: 'lina@example.com',
      provider: 'email',
      role: 'player',
      status: 'pending',
      joinedAt: now - 5 * hour,
      lastSeen: now - 5 * hour,
      races: 0,
      wpm: 0,
      country: 'Morocco',
      flag: 'MA',
    },
    {
      id: 'usr_faris',
      name: 'Faris H.',
      handle: 'faris',
      email: 'faris@example.com',
      provider: 'google',
      role: 'player',
      status: 'suspended',
      joinedAt: now - 44 * day,
      lastSeen: now - 12 * day,
      races: 141,
      wpm: 71,
      country: 'UAE',
      flag: 'AE',
    },
  ]
}

function read<T>(key: string): T | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {}
}

export function loadUsers(): AdminUser[] {
  const saved = read<AdminUser[]>(USERS_KEY)
  if (saved) return saved
  const seeded = seedUsers()
  write(USERS_KEY, seeded)
  return seeded
}

export function saveUsers(users: AdminUser[]) {
  write(USERS_KEY, users)
}

export function updateUser(userId: string, patch: Partial<AdminUser>): AdminUser[] {
  const users = loadUsers().map((user) => (user.id === userId ? { ...user, ...patch } : user))
  saveUsers(users)
  return users
}

export function inviteUser(email: string, role: UserRole): AdminUser[] {
  const users = loadUsers()
  const handle = email.split('@')[0]?.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 20) || `player_${users.length + 1}`
  const next: AdminUser = {
    id: `usr_${Date.now()}`,
    name: handle,
    handle,
    email,
    provider: 'email',
    role,
    status: 'pending',
    joinedAt: Date.now(),
    lastSeen: Date.now(),
    races: 0,
    wpm: 0,
    country: '—',
    flag: '—',
  }
  const updated = [next, ...users]
  saveUsers(updated)
  return updated
}

export function deleteUser(userId: string): AdminUser[] {
  const updated = loadUsers().filter((user) => user.id !== userId)
  saveUsers(updated)
  return updated
}

export function loadUserLog(): UserEvent[] {
  return read<UserEvent[]>(USER_LOG_KEY) ?? []
}

export function logUserEvent(event: Omit<UserEvent, 'id' | 'at'>): UserEvent[] {
  const next: UserEvent = {
    ...event,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
  }
  const log = [next, ...loadUserLog()].slice(0, 40)
  write(USER_LOG_KEY, log)
  return log
}
