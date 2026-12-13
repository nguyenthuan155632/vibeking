import { parseObserverStatus } from '#/features/workbench/monitoring/lib/parse-status'
import { formatNumber } from '#/i18n/format'
import { cn } from '#/shared/lib/utils'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/shared/ui/table'
import * as React from 'react'
import { useTranslation } from 'react-i18next'

const COUNT_COLUMNS = ['processing', 'pending', 'completed', 'errors'] as const

const COUNT_TONES = {
  completed: 'font-semibold text-foreground',
  errors: 'font-semibold text-destructive',
  pending: 'font-medium text-warning',
  processing: 'font-medium text-info',
}

export interface ParsedQueueRow {
  name: string
  processing: number
  pending: number
  completed: number
  errors: number
  total: number
}

// Parse the Observer status string into structured queue rows
function parseQueueStatus(status: string): ParsedQueueRow[] {
  if (!status) return []
  const blocks = parseObserverStatus(status)
  const tableBlock = blocks.find((b) => b.kind === 'table')
  if (!tableBlock) return []

  const headers = tableBlock.headers
  const col = {
    name: headers.findIndex((h) => h === 'Queue'),
    inProgress: headers.findIndex((h) => h === 'In Progress'),
    pending: headers.findIndex((h) => h === 'Pending'),
    processed: headers.findIndex((h) => h === 'Processed'),
    errors: headers.findIndex((h) => h === 'Errors'),
    total: headers.findIndex((h) => h === 'Total'),
  }

  return tableBlock.rows.map((row) => ({
    name: col.name >= 0 ? (row[col.name] ?? '') : '',
    processing:
      col.inProgress >= 0 ? parseInt(row[col.inProgress] ?? '0', 10) || 0 : 0,
    pending: col.pending >= 0 ? parseInt(row[col.pending] ?? '0', 10) || 0 : 0,
    completed:
      col.processed >= 0 ? parseInt(row[col.processed] ?? '0', 10) || 0 : 0,
    errors: col.errors >= 0 ? parseInt(row[col.errors] ?? '0', 10) || 0 : 0,
    total: col.total >= 0 ? parseInt(row[col.total] ?? '0', 10) || 0 : 0,
  }))
}

export interface QueueStatusCardProps {
  title?: string
  /** Raw status text of the queue component returned by the Observer system */
  status?: string
  customRows?: ParsedQueueRow[]
}

export function QueueStatusCard({
  title,
  status = '',
  customRows,
}: QueueStatusCardProps) {
  const { t } = useTranslation('monitoringPage')
  const parsedFromStatus = React.useMemo(
    () => parseQueueStatus(status),
    [status],
  )
  const rows = customRows ?? parsedFromStatus

  const getQueueDisplayName = (name: string): string => {
    const lower = name.toLowerCase()
    if (lower === 'total') return t('queue.totalRow')
    if (lower.includes('embedding')) return t('queue.embedding')
    if (lower.includes('semantic-node') || lower.includes('semantic_node'))
      return t('queue.semanticNodes')
    if (lower.includes('semantic')) return t('queue.semantic')
    if (lower.includes('externalparse') || lower.includes('external_parse'))
      return t('queue.externalParse')
    if (lower.includes('sessioncommit') || lower.includes('session_commit'))
      return t('queue.sessionCommit')
    return name
  }

  return (
    <section className="rounded-3xl border border-border bg-card px-6 pt-6 pb-3">
      <h2 className="eyebrow">{title ?? t('queue.title')}</h2>
      {rows.length === 0 ? (
        <p className="py-6 text-[13px] text-body">{t('queue.noData')}</p>
      ) : (
        <Table className="mt-2 table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead className="w-2/5 px-0">
                {t('queue.queueName')}
              </TableHead>
              {COUNT_COLUMNS.map((column) => (
                <TableHead key={column} className="px-0 text-right">
                  {t(`queue.${column}`)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const isTotal = row.name.toUpperCase() === 'TOTAL'
              return (
                <TableRow
                  key={row.name}
                  className={cn('hover:bg-transparent', isTotal && 'border-0')}
                >
                  <TableCell
                    className={cn(
                      'h-[38px] truncate px-0 py-0 text-[13px]',
                      isTotal && 'font-semibold',
                    )}
                  >
                    {getQueueDisplayName(row.name)}
                  </TableCell>
                  {COUNT_COLUMNS.map((column) => (
                    <TableCell
                      key={column}
                      className={cn(
                        'h-[38px] px-0 py-0 text-right font-mono text-[12.5px] tabular-nums',
                        row[column] > 0 ? COUNT_TONES[column] : 'text-faint',
                      )}
                    >
                      {formatNumber(row[column])}
                    </TableCell>
                  ))}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </section>
  )
}
