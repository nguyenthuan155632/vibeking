import type { NavItem, NavSubItem } from '#/app/navigation/workbench-navigation'
import { StudioHeader } from '#/app/layouts/studio-header'
import { StudioManagementNavigation } from '#/app/navigation/studio-management-navigation'
import {
  NAV_ITEMS,
  NAV_SECTIONS,
  NavGroupItem,
} from '#/app/navigation/workbench-navigation'
import { GeneratedCredentialDialog } from '#/features/connection/components/generated-credential-dialog'
import { StudioVersion } from '#/features/connection/components/studio-version'
import { useAppConnection } from '#/features/connection/hooks/use-app-connection'
import { useStudioMode } from '#/features/connection/hooks/use-studio-mode'
import { useStudioService } from '#/features/connection/hooks/use-studio-service'
import {
  connectionSettingsPath,
  isManagementPath,
  isSharedStudioPath,
} from '#/features/connection/lib/studio-mode'
import {
  featureForPath,
  isStudioFeatureVisible,
} from '#/shared/lib/studio-service'
import { ScrollArea } from '#/shared/ui/scroll-area'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '#/shared/ui/sidebar'
import { Link, useRouterState } from '@tanstack/react-router'
import type * as React from 'react'
import { useTranslation } from 'react-i18next'

export function StudioLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation(['appShell', 'common'])
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const { connectionRole, serverMode, studioMode } = useAppConnection()
  const service = useStudioService()
  const { provider } = service
  const { canManage } = useStudioMode()
  const managementMode =
    isManagementPath(pathname) ||
    (isSharedStudioPath(pathname) && canManage && studioMode === 'management')
  const settingsPath = connectionSettingsPath(
    pathname,
    managementMode ? 'management' : 'workbench',
  )
  const visibleNavItems = NAV_ITEMS.filter((item) => {
    const feature = featureForPath(item.to)
    return (
      !feature || (service.ready && isStudioFeatureVisible(provider, feature))
    )
  })

  return (
    <SidebarProvider
      defaultOpen
      className="flex h-svh min-h-0 flex-col overflow-hidden bg-sidebar"
    >
      <StudioHeader
        managementMode={managementMode}
        canManage={canManage}
        settingsPath={settingsPath}
      />
      <div className="flex min-h-0 flex-1">
        <Sidebar
          variant="sidebar"
          collapsible="icon"
          className="top-14 h-[calc(100svh-3.5rem)]"
        >
          <SidebarContent className="gap-0 py-1">
            {managementMode && canManage ? (
              <StudioManagementNavigation
                pathname={pathname}
                isRoot={connectionRole === 'root'}
                developmentMode={serverMode === 'dev'}
              />
            ) : null}
            {!managementMode &&
              NAV_SECTIONS.filter((section) =>
                visibleNavItems.some((item) => item.section === section.id),
              ).map((section) => (
                <SidebarGroup key={section.id} className="pb-1">
                  <SidebarGroupLabel className="h-7 px-2 pt-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-sidebar-foreground/45">
                    {t(section.titleKey, { ns: 'appShell' })}
                  </SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {visibleNavItems
                        .filter((item) => item.section === section.id)
                        .map((item) => {
                          const isActive =
                            pathname === item.to ||
                            pathname.startsWith(`${item.to}/`)
                          const title = t(item.titleKey, { ns: 'appShell' })

                          if (item.children) {
                            return (
                              <NavGroupItem
                                key={item.id}
                                item={
                                  item as NavItem & {
                                    children: readonly NavSubItem[]
                                  }
                                }
                                pathname={pathname}
                                title={title}
                                t={t}
                              />
                            )
                          }

                          const Icon = item.icon

                          return (
                            <SidebarMenuItem key={item.id}>
                              <SidebarMenuButton
                                render={<Link to={item.to} />}
                                isActive={isActive}
                                tooltip={title}
                                className="h-9"
                              >
                                <Icon />
                                <span>{title}</span>
                              </SidebarMenuButton>
                            </SidebarMenuItem>
                          )
                        })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              ))}
          </SidebarContent>
          <SidebarFooter className="hidden items-end justify-between gap-2 border-t border-sidebar-border/70 px-2 py-1 group-data-[collapsible=icon]:items-center md:flex">
            <StudioVersion />
            <SidebarTrigger className="hidden shrink-0 md:inline-flex" />
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="min-h-0 flex-1 overflow-hidden rounded-none border-0 bg-background shadow-none ring-0 md:m-0 md:ml-0">
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex w-full flex-col gap-6 px-4 py-6 md:px-6">
              {children}
            </div>
          </ScrollArea>
        </SidebarInset>
      </div>

      <GeneratedCredentialDialog />
    </SidebarProvider>
  )
}
