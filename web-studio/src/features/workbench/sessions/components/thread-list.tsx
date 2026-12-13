import { Link, useNavigate } from '@tanstack/react-router'
import {
  LoaderCircleIcon,
  MessageSquareIcon,
  SearchIcon,
  Trash2Icon,
} from 'lucide-react'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { useAppConnection } from '#/features/connection/hooks/use-app-connection'
import { groupByDay } from '#/features/workbench/sessions/lib/group-by-day'
import { useSessionTitles } from '#/features/workbench/sessions/lib/use-session-titles'
import {
  useDeleteSession,
  useSessionListByRecency,
} from '#/features/workbench/sessions/lib/use-sessions'
import { normalizeVkClientError } from '#/shared/api/vk-client/index'
import { cn } from '#/shared/lib/utils'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '#/shared/ui/alert-dialog'
import { Button } from '#/shared/ui/button'
import { Input } from '#/shared/ui/input'

interface ThreadListProps {
  activeSessionId?: string
  className?: string
}

export function ThreadList({ activeSessionId, className }: ThreadListProps) {
  const { i18n, t } = useTranslation('sessions')
  const { identityScopeKey } = useAppConnection()
  const navigate = useNavigate()
  const {
    data: sessions,
    error: listError,
    isError,
    isFetching,
    isPending,
    refetch,
  } = useSessionListByRecency()
  const { getTitle, removeTitle } = useSessionTitles(identityScopeKey)
  const deleteSession = useDeleteSession()
  const [filter, setFilter] = useState('')
  const needle = filter.trim().toLowerCase()
  const visibleSessions = needle
    ? sessions.filter(({ session_id: id }) =>
        `${id}\n${getTitle(id)}`.toLowerCase().includes(needle),
      )
    : sessions
  const [sessionToDelete, setSessionToDelete] = useState<{
    id: string
    title: string
  } | null>(null)

  const handleDeleteSession = useCallback(async () => {
    if (!sessionToDelete) return

    try {
      await deleteSession.mutateAsync(sessionToDelete.id)
      removeTitle(sessionToDelete.id)

      if (activeSessionId === sessionToDelete.id) {
        const nextSession = sessions.find(
          (session) => session.session_id !== sessionToDelete.id,
        )
        void navigate({
          to: '/sessions',
          search: { s: nextSession?.session_id },
        })
      }
      toast.success(t('threadList.deleteSuccess'))
      setSessionToDelete(null)
    } catch (error) {
      toast.error(
        t('threadList.deleteFailed', {
          error: error instanceof Error ? error.message : String(error),
        }),
      )
    }
  }, [
    activeSessionId,
    deleteSession,
    navigate,
    removeTitle,
    sessionToDelete,
    sessions,
    t,
  ])

  return (
    <aside
      className={cn(
        'flex h-full w-[342px] shrink-0 flex-col overflow-hidden rounded-2xl border border-border bg-card',
        className,
      )}
    >
      <div className="shrink-0 border-b border-hairline px-[18px] pt-5 pb-3">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="pane-title">{t('threadList.title')}</h1>
          {!isPending && (!isError || sessions.length > 0) ? (
            <p className="font-mono text-xs text-muted-foreground">
              {t('threadList.count', { count: sessions.length })}
            </p>
          ) : null}
        </div>
        <div className="relative mt-3.5">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            aria-label={t('threadList.filter')}
            placeholder={t('threadList.filter')}
            className="pl-9 font-mono text-xs!"
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {isError ? (
          <div
            role="alert"
            className="mb-2 grid gap-2 rounded-lg border border-destructive/30 p-3 text-sm"
          >
            <p className="font-medium text-destructive">
              {t('threadList.loadFailed')}
            </p>
            <p className="wrap-anywhere text-xs text-muted-foreground">
              {normalizeVkClientError(listError).message}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              {t('threadList.retry')}
            </Button>
          </div>
        ) : null}
        {isPending ? (
          <div className="flex h-28 items-center justify-center gap-2 text-sm text-muted-foreground">
            <LoaderCircleIcon className="size-4 animate-spin" />
            <span>{t('threadList.loading')}</span>
          </div>
        ) : sessions.length === 0 ? (
          isError ? null : (
            <div className="flex h-48 flex-col items-center justify-center gap-1.5 px-6 text-center">
              <p className="font-medium">{t('threadList.emptyTitle')}</p>
              <p className="text-[13px] leading-relaxed text-body">
                {t('threadList.emptyDescription')}
              </p>
            </div>
          )
        ) : visibleSessions.length === 0 ? (
          <p className="px-4 py-8 text-center text-[13px] text-body">
            {t('threadList.noMatch')}
          </p>
        ) : (
          groupByDay(visibleSessions, (session) => session.mod_time).map(
            ({ group, items }) => (
              <section key={group}>
                <h2 className="eyebrow px-2.5 pt-5 pb-2 text-[11px]">
                  {t(`threadList.groups.${group}`)}
                </h2>
                {items.map((session) => {
                  const isActive = activeSessionId === session.session_id
                  const title = getTitle(session.session_id)
                  return (
                    <div
                      key={session.session_id}
                      className={cn(
                        'group/session relative mb-0.5 rounded-lg',
                        isActive
                          ? 'bg-primary text-primary-foreground'
                          : 'hover:bg-muted',
                      )}
                    >
                      <Link
                        to="/sessions"
                        search={{ s: session.session_id }}
                        className="flex min-w-0 items-start gap-2.5 rounded-lg px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <MessageSquareIcon
                          className="mt-0.5 size-3.5 shrink-0 opacity-70"
                          strokeWidth={1.8}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-mono text-[12.5px] leading-tight">
                            {title}
                          </span>
                          <span
                            className={cn(
                              'mt-1 block text-xs leading-tight',
                              isActive ? 'opacity-65' : 'text-muted-foreground',
                            )}
                          >
                            {formatSessionTime(
                              session.mod_time,
                              group === 'earlier',
                              i18n.resolvedLanguage,
                            )}
                          </span>
                        </span>
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          setSessionToDelete({ id: session.session_id, title })
                        }
                        disabled={deleteSession.isPending}
                        className="absolute right-2 bottom-1.5 flex size-6 items-center justify-center rounded-md opacity-0 outline-none group-hover/session:opacity-70 hover:text-destructive hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={t('threadList.deleteSession', { title })}
                        title={t('threadList.deleteSession', { title })}
                      >
                        <Trash2Icon className="size-3.5" />
                      </button>
                    </div>
                  )
                })}
              </section>
            ),
          )
        )}
      </div>

      <AlertDialog
        open={Boolean(sessionToDelete)}
        onOpenChange={(open) => {
          if (!open && !deleteSession.isPending) setSessionToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('threadList.deleteConfirmTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('threadList.deleteConfirmDescription', {
                title: sessionToDelete?.title,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteSession.isPending}>
              {t('threadList.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteSession.isPending}
              onClick={(event) => {
                event.preventDefault()
                void handleDeleteSession()
              }}
            >
              {deleteSession.isPending
                ? t('threadList.deleting')
                : t('threadList.confirmDelete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  )
}

function formatSessionTime(
  value: string,
  withDate: boolean,
  locale?: string,
): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  return new Intl.DateTimeFormat(locale, {
    ...(withDate ? { day: 'numeric', month: 'short' } : {}),
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}
