import { resolveStudioManagementCapabilities } from '#/features/connection/lib/studio-permissions'
import type {
  ConnectionDraft,
  ConnectionRole,
} from '#/features/connection/lib/types'
import type { ServiceProvider } from '#/shared/lib/studio-service'
import type { ServerMode } from '#/shared/types/auth'

export type StudioMode = 'management' | 'workbench'
export function isManagementPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}
export function isConnectionSettingsPath(pathname: string): boolean {
  return (
    pathname === '/settings' ||
    pathname === '/admin/settings' ||
    pathname === '/connections/new' ||
    pathname.startsWith('/connections/') ||
    pathname === '/admin/connections/new' ||
    pathname.startsWith('/admin/connections/')
  )
}
export function isServerConfigurationPath(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === '/admin/configuration/server'
}
export function hasStudioAccountScope(pathname: string): boolean {
  return !isServerConfigurationPath(pathname)
}
export function resolveStudioMode(pathname: string): StudioMode {
  return isManagementPath(pathname) ? 'management' : 'workbench'
}
export function connectionSettingsPath(
  pathname: string,
): '/settings' | '/admin/settings' {
  return isManagementPath(pathname) ? '/admin/settings' : '/settings'
}
export function canOpenManagement(input: {
  provider: ServiceProvider
  connection: ConnectionDraft
  role: ConnectionRole
  isRoleLoading: boolean
  serverMode: ServerMode
}): boolean {
  // Dev mode has no keys; its management surface is the local root's server
  // configuration only.
  if (input.serverMode === 'dev')
    return (
      input.provider === 'opensource' &&
      !input.isRoleLoading &&
      input.role === 'root'
    )
  return resolveStudioManagementCapabilities({
    serviceProvider: input.provider,
    hasControlCredential: Boolean(input.connection.adminApiKey.trim()),
    role: input.role,
    isRoleLoading: input.isRoleLoading,
    serverMode: input.serverMode,
  }).canManageUsers
}

function preferenceKey(connection: ConnectionDraft): string {
  return `ov_studio_entry:${JSON.stringify([connection.baseUrl.trim().replace(/\/+$/, ''), connection.accountId])}`
}
export function readPreferredMode(
  connection: ConnectionDraft,
  profileId?: string,
): StudioMode | null {
  try {
    const mode =
      (profileId
        ? localStorage.getItem(`ov_studio_entry_profile:${profileId}`)
        : null) ?? localStorage.getItem(preferenceKey(connection))
    return mode === 'management' || mode === 'workbench' ? mode : null
  } catch {
    return null
  }
}
export function savePreferredMode(
  connection: ConnectionDraft,
  mode: StudioMode,
  profileId?: string,
): void {
  try {
    localStorage.setItem(
      profileId
        ? `ov_studio_entry_profile:${profileId}`
        : preferenceKey(connection),
      mode,
    )
  } catch {
    // Preferences are optional when storage is unavailable.
  }
}
export function resolveStudioEntry({
  canManage,
  connection,
  provider,
  preferredMode,
  serverMode,
}: {
  canManage: boolean
  connection: ConnectionDraft
  provider: ServiceProvider
  preferredMode: StudioMode | null
  serverMode?: ServerMode
}): '/admin' | '/home' | '/filesystem' {
  const hasDataIdentity =
    Boolean(connection.apiKey) ||
    serverMode === 'trusted' ||
    serverMode === 'dev'
  if (canManage && (preferredMode === 'management' || !hasDataIdentity))
    return '/admin'
  return provider === 'opensource' ? '/home' : '/filesystem'
}

export function newConnectionPath(
  settingsPath: '/settings' | '/admin/settings',
): '/connections/new' | '/admin/connections/new' {
  return settingsPath === '/admin/settings'
    ? '/admin/connections/new'
    : '/connections/new'
}
