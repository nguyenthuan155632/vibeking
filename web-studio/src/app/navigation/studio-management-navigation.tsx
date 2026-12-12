import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '#/shared/ui/sidebar'
import { Link } from '@tanstack/react-router'
import { ServerCogIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const serviceItems = [
  {
    to: '/admin/configuration/server',
    title: 'appShell:modes.serverConfiguration',
    icon: ServerCogIcon,
  },
] as const

export function StudioManagementNavigation({
  pathname,
  isRoot,
}: {
  pathname: string
  isRoot: boolean
}) {
  const { t } = useTranslation(['appShell', 'settings'])
  if (!isRoot) return null
  return (
    <SidebarGroup className="pb-1">
      <SidebarGroupLabel className="h-7 px-2 pt-2 text-[11px] font-semibold text-sidebar-foreground/45">
        {t('appShell:sidebar.groups.services')}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {serviceItems.map(({ to, title, icon: Icon }) => (
            <SidebarMenuItem key={to}>
              <SidebarMenuButton
                render={<Link to={to} />}
                isActive={pathname.replace(/\/$/, '') === to}
                tooltip={t(title)}
                className="h-9"
              >
                <Icon />
                <span>{t(title)}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
