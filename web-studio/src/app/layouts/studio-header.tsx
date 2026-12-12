import { StudioApiKeyMenu } from '#/features/connection/components/studio-api-key-menu'
import { StudioModeSwitch } from '#/features/connection/components/studio-mode-switch'
import { StudioScopeSwitcher } from '#/features/connection/components/studio-scope-switcher'
import { StudioSettingsMenu } from '#/features/connection/components/studio-settings-menu'
import { useAppConnection } from '#/features/connection/hooks/use-app-connection'
import { hasStudioAccountScope } from '#/features/connection/lib/studio-mode'
import { VibeKingMark } from '#/shared/components/vibeking-mark'
import { resolveConfiguredServiceProvider } from '#/shared/lib/studio-service'
import { SidebarTrigger } from '#/shared/ui/sidebar'
import { Link, useRouterState } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

export function StudioHeader({
  managementMode,
  canManage,
  settingsPath,
}: {
  managementMode: boolean
  canManage: boolean
  settingsPath: '/settings' | '/admin/settings'
}) {
  const { t } = useTranslation('appShell')
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const showAccountScope = hasStudioAccountScope(pathname)
  const { connection, identityScopeKey } = useAppConnection()
  const showManagementEntry =
    canManage ||
    resolveConfiguredServiceProvider(
      connection.baseUrl,
      connection.serviceSelection,
    ) === 'opensource'
  return (
    <header className="z-20 flex h-[60px] shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3 sm:gap-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-6">
        <SidebarTrigger className="shrink-0 md:hidden" />
        <Link
          to={managementMode ? '/admin' : '/'}
          aria-label={t('studioSettings.brand')}
          className="flex shrink-0 items-center gap-2.5 rounded-md lg:w-52 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-[30px] items-center justify-center rounded-md bg-ink text-brand">
            <VibeKingMark className="size-[18px]" />
          </span>
          <span className="hidden font-heading text-xl leading-none font-bold tracking-[-0.03em] text-foreground sm:inline">
            {t('studioSettings.brand')}
          </span>
        </Link>
        <StudioScopeSwitcher
          key={`${identityScopeKey}:${managementMode}:${showAccountScope}`}
          settingsPath={settingsPath}
          managementMode={managementMode}
          showAccountScope={showAccountScope}
        />
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {managementMode ? (
          <span className="eyebrow mr-2 hidden text-[11px] xl:inline">
            {t('modes.management')}
          </span>
        ) : null}
        {showManagementEntry ? (
          <StudioModeSwitch
            key={`${identityScopeKey}:${managementMode}`}
            managementMode={managementMode}
            canManage={canManage}
          />
        ) : null}
        <StudioApiKeyMenu managementMode={managementMode} />
        <StudioSettingsMenu
          key={`${connection.baseUrl}:${connection.accountId}`}
          canManage={canManage}
          managementMode={managementMode}
        />
      </div>
    </header>
  )
}
