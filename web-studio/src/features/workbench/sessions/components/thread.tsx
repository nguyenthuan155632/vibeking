import { CopyIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { useAppConnection } from '#/features/connection/hooks/use-app-connection'
import { useStudioService } from '#/features/connection/hooks/use-studio-service'
import { MemoryImpact } from '#/features/workbench/sessions/components/memory-impact'
import { MessageList } from '#/features/workbench/sessions/components/message-list'
import { useSessionTitles } from '#/features/workbench/sessions/lib/use-session-titles'
import {
  useSession,
  useSessionMessages,
} from '#/features/workbench/sessions/lib/use-sessions'
import { formatDateTime } from '#/i18n/format'
import { copyTextToClipboard } from '#/shared/lib/clipboard'
import { Button } from '#/shared/ui/button'

interface ThreadProps {
  sessionId: string
}

export function Thread(props: ThreadProps) {
  const { identityScopeKey } = useAppConnection()
  return (
    <SessionThread key={`${identityScopeKey}:${props.sessionId}`} {...props} />
  )
}

function SessionThread({ sessionId }: ThreadProps) {
  const { t } = useTranslation('sessions')
  const service = useStudioService()
  const { identityScopeKey } = useAppConnection()
  const { getTitle } = useSessionTitles(identityScopeKey)
  const title = getTitle(sessionId)

  const { data: session } = useSession(sessionId)
  const {
    data: historyMessages,
    isPending: historyLoading,
    error: historyError,
  } = useSessionMessages(sessionId)
  const messages = historyMessages ?? []

  const isEmpty = messages.length === 0
  const started = new Date(session?.created_at ?? '')
  const startedAt = Number.isNaN(started.getTime())
    ? undefined
    : formatDateTime(started, { dateStyle: 'short', timeStyle: 'short' })

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <header className="flex items-center justify-between gap-4 border-b border-hairline py-3 pr-3 pl-6">
        <div className="min-w-0">
          <p className="eyebrow text-[11px]">
            {t('chat.caption')}
            {startedAt ? ` · ${startedAt}` : null}
          </p>
          <h2 className="mt-1 truncate font-mono text-sm">
            {title || sessionId}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('chat.copyId')}
            title={t('chat.copyId')}
            onClick={() => {
              void copyTextToClipboard(sessionId).then(() =>
                toast.success(t('chat.idCopied')),
              )
            }}
          >
            <CopyIcon />
          </Button>
          {service.provider === 'opensource' ? (
            <MemoryImpact session={session} />
          ) : null}
        </div>
      </header>

      <div className="flex flex-1 flex-col items-center overflow-y-auto px-4 pt-7 pb-8 @min-[56rem]/sessions:px-8">
        {historyLoading ? (
          <div role="status" className="py-6 text-sm text-muted-foreground">
            {t('threadList.loading')}
          </div>
        ) : historyError ? (
          <div role="alert" className="py-6 text-sm text-destructive">
            {t('chat.historyLoadFailed', { error: historyError.message })}
          </div>
        ) : isEmpty ? (
          <ThreadEmpty />
        ) : (
          <MessageList messages={messages} />
        )}
      </div>
    </div>
  )
}

function ThreadEmpty() {
  const { t } = useTranslation('sessions')

  return (
    <p className="flex grow items-center text-[13.5px] text-body">
      {t('chat.emptyReadDescription')}
    </p>
  )
}
