import { ChevronRightIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { cn } from '#/shared/lib/utils'
import { StatusDot } from '#/shared/components/page'
import { Button } from '#/shared/ui/button'
import { TableCell, TableRow } from '#/shared/ui/table'
import type { ConsoleAuditLogItem } from '@ov-server/api/v1/console'

import {
  formatDuration,
  formatTimeParts,
  methodTone,
  normalizeStatus,
} from '#/features/workbench/request-logs/lib/format'

type RequestLogRowProps = {
  log: ConsoleAuditLogItem
  /** Longest call on the page; the duration bars are drawn against it. */
  longestMs?: number
}

export function RequestLogRow({ log, longestMs = 0 }: RequestLogRowProps) {
  const { t } = useTranslation('requestLogs')
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  const status = normalizeStatus(log.status_code)
  const method = log.method ?? '-'
  const route = log.route || '/'
  const { day, time } = formatTimeParts(log.created_at)
  const barPercent =
    longestMs > 0 ? ((log.duration_ms ?? 0) / longestMs) * 100 : 0
  const isSlow = (log.duration_ms ?? 0) > 1000
  const hasErrorDetails = Boolean(
    log.error_code || log.error_message || log.error_details,
  )
  const hasStructuredDetails = Boolean(
    log.error_details && Object.keys(log.error_details).length > 0,
  )
  const serializedDetails = hasStructuredDetails
    ? JSON.stringify(log.error_details, null, 2)
    : null

  const toggleExpanded = () => {
    if (hasErrorDetails) {
      setExpanded((value) => !value)
    }
  }

  return (
    <>
      <TableRow
        className={cn(hasErrorDetails && 'cursor-pointer')}
        onClick={hasErrorDetails ? toggleExpanded : undefined}
      >
        <TableCell className="font-mono text-[12.5px] whitespace-nowrap">
          <span className="text-faint">{day}</span> {time}
        </TableCell>
        <TableCell>
          <span className="rounded-sm bg-muted px-[7px] py-[3px] font-mono text-[11.5px]">
            {log.api_type || '-'}
          </span>
        </TableCell>
        <TableCell
          className={cn('font-mono text-xs font-medium', methodTone(method))}
        >
          {method}
        </TableCell>
        <TableCell className="max-w-[34rem]">
          <div className="truncate font-mono text-[12.5px]" title={route}>
            {route.split(/(\{[^}]*\})/).map((part, index) => (
              <span
                key={`${index}-${part}`}
                className={part.startsWith('{') ? 'text-faint' : undefined}
              >
                {part}
              </span>
            ))}
          </div>
        </TableCell>
        <TableCell>
          <div className="flex items-center gap-1">
            <StatusDot
              tone={status === 'error' ? 'bad' : 'good'}
              className="font-mono"
            >
              {log.status_code ?? t(`status.${status}`)}
            </StatusDot>
            {hasErrorDetails ? (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-controls={detailsId}
                aria-expanded={expanded}
                aria-label={t(expanded ? 'details.hide' : 'details.show')}
                onClick={(event) => {
                  event.stopPropagation()
                  toggleExpanded()
                }}
              >
                <ChevronRightIcon
                  className={cn(
                    'transition-transform',
                    expanded && 'rotate-90',
                  )}
                />
              </Button>
            ) : null}
          </div>
        </TableCell>
        <TableCell
          className={cn(
            'font-mono text-[12.5px] whitespace-nowrap tabular-nums',
            isSlow && 'text-warning',
          )}
        >
          <span className="flex items-center justify-end gap-2">
            <span
              aria-hidden="true"
              className="h-1 w-12 overflow-hidden rounded-full bg-hairline"
            >
              <span
                className="block h-full rounded-full bg-current"
                style={{ width: `${barPercent}%` }}
              />
            </span>
            {formatDuration(log.duration_ms)}
          </span>
        </TableCell>
        <TableCell
          className="max-w-60 truncate font-mono text-xs text-body"
          title={log.request_id ?? undefined}
        >
          {log.request_id || '-'}
        </TableCell>
        <TableCell className="max-w-52 truncate font-mono text-xs text-body">
          {log.account_id || '-'} / {log.user_id || '-'}
        </TableCell>
      </TableRow>
      {hasErrorDetails && expanded ? (
        <TableRow id={detailsId} className="bg-subtle hover:bg-subtle">
          <TableCell colSpan={8} className="whitespace-normal px-4 py-3">
            <div className="grid gap-3 text-sm md:grid-cols-[12rem_minmax(0,1fr)]">
              <div>
                <div className="eyebrow text-[11px]">{t('details.code')}</div>
                <div className="mt-1 font-mono text-xs text-foreground">
                  {log.error_code || '-'}
                </div>
              </div>
              <div>
                <div className="eyebrow text-[11px]">
                  {t('details.message')}
                </div>
                <div className="mt-1 break-words text-foreground">
                  {log.error_message || '-'}
                </div>
              </div>
              {serializedDetails ? (
                <div className="md:col-span-2">
                  <div className="eyebrow text-[11px]">{t('details.data')}</div>
                  <pre className="mt-1 overflow-x-auto rounded-lg border bg-card p-3 font-mono text-xs whitespace-pre-wrap text-foreground">
                    {serializedDetails}
                  </pre>
                </div>
              ) : null}
            </div>
          </TableCell>
        </TableRow>
      ) : null}
    </>
  )
}
