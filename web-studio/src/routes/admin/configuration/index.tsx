import { createFileRoute, Navigate } from '@tanstack/react-router'

export const Route = createFileRoute('/admin/configuration/')({
  component: () => <Navigate replace to="/admin/configuration/server" />,
})
