import { ServerSettingsIcon } from '#/app/navigation/nav-icons'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '#/shared/ui/sidebar'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

const serviceItems = [
  {
    to: '/admin/configuration/server',
    title: 'appShell:modes.serverConfiguration',
    icon: ServerSettingsIcon,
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
    <SidebarGroup className="p-0">
      <SidebarGroupLabel className="h-auto rounded-none px-3 pt-0 pb-2.5 font-mono text-[11px] leading-[1.4] font-normal text-muted-foreground lowercase">
        <span aria-hidden="true" className="whitespace-pre">
          {'// '}
        </span>
        {t('appShell:sidebar.groups.services')}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
          {serviceItems.map(({ to, title, icon: Icon }) => (
            <SidebarMenuItem key={to}>
              <SidebarMenuButton
                render={<Link to={to} />}
                isActive={pathname.replace(/\/$/, '') === to}
                tooltip={t(title)}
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
