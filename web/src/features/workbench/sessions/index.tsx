import { getRouteApi, Link } from '@tanstack/react-router'
import { ArrowLeftIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Thread } from '#/features/workbench/sessions/components/thread'
import { ThreadList } from '#/features/workbench/sessions/components/thread-list'
import { cn } from '#/shared/lib/utils'
import { Button } from '#/shared/ui/button'

const routeApi = getRouteApi('/sessions/')

export function SessionsPage() {
  const { t } = useTranslation('sessions')
  const { s: activeSessionId } = routeApi.useSearch()

  return (
    <div className="@container/sessions pane-page flex min-w-0 gap-3">
      <ThreadList
        activeSessionId={activeSessionId}
        className={
          activeSessionId
            ? 'hidden @min-[40rem]/sessions:flex'
            : 'w-full @min-[40rem]/sessions:w-[342px]'
        }
      />
      <section
        className={cn(
          'min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card',
          activeSessionId ? 'flex' : 'hidden @min-[40rem]/sessions:flex',
        )}
      >
        {activeSessionId ? (
          <>
            <div className="shrink-0 border-b border-border/70 px-4 py-2 @min-[40rem]/sessions:hidden">
              <Button
                render={<Link to="/sessions" search={{ s: undefined }} />}
                nativeButton={false}
                variant="ghost"
                size="sm"
              >
                <ArrowLeftIcon />
                {t('threadList.backToList')}
              </Button>
            </div>
            <div className="min-h-0 flex-1">
              <Thread sessionId={activeSessionId} />
            </div>
          </>
        ) : (
          <SessionsEmpty />
        )}
      </section>
    </div>
  )
}

function SessionsEmpty() {
  const { t } = useTranslation('sessions')

  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
      <h2 className="pane-title">{t('empty.title')}</h2>
      <p className="text-[13.5px] text-body">{t('empty.description')}</p>
    </div>
  )
}
