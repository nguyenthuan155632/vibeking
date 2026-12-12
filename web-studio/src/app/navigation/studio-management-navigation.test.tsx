// @vitest-environment jsdom
import { StudioManagementNavigation } from '#/app/navigation/studio-management-navigation'
import '#/i18n'
import { SidebarProvider } from '#/shared/ui/sidebar'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

vi.mock('#/shared/hooks/use-mobile', () => ({ useIsMobile: () => false }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    children,
    ...props
  }: {
    to: string
    children?: React.ReactNode
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}))
afterEach(cleanup)
it.each([
  ['/admin/configuration/server', true],
  ['/admin/configuration', false],
])('links only to server configuration (%s)', (pathname, active) => {
  render(
    <SidebarProvider>
      <StudioManagementNavigation pathname={pathname} isRoot />
    </SidebarProvider>,
  )
  const [link, ...others] = screen.getAllByRole('link')
  expect(others).toEqual([])
  expect(link.getAttribute('href')).toBe('/admin/configuration/server')
  expect(link.hasAttribute('data-active')).toBe(active)
})

it('shows nothing without root access', () => {
  render(
    <SidebarProvider>
      <StudioManagementNavigation pathname="/admin" isRoot={false} />
    </SidebarProvider>,
  )
  expect(screen.queryAllByRole('link')).toEqual([])
})
