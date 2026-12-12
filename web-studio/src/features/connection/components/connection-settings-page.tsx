import { ConnectionProfilesList } from '#/features/connection/components/connection-profiles'
import { PageHeader } from '#/shared/components/page'
import { useTranslation } from 'react-i18next'

// Local connection configuration is also the recovery page for an unavailable server.
export function ConnectionSettingsPage() {
  const { t } = useTranslation('studio')
  return (
    <div className="flex w-full min-w-0 flex-col gap-5">
      <PageHeader
        eyebrow={t('appShell:footer.eyebrow')}
        title={t('appShell:footer.connection')}
      />
      <ConnectionProfilesList />
    </div>
  )
}
