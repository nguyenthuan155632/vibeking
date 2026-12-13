import type * as React from 'react'
import { useTranslation } from 'react-i18next'

import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '#/shared/ui/table'
import type { ConsoleAuditLogItem } from '@vk-server/api/v1/console'

import { EmptyLogsState } from '#/features/workbench/request-logs/components/empty-logs-state'
import { RequestLogFilters } from '#/features/workbench/request-logs/components/filters'
import { PAGE_SIZE_OPTIONS } from '#/features/workbench/request-logs/constants/audit'
import { Pager } from '#/shared/components/pager'
import { RequestLogRow } from '#/features/workbench/request-logs/components/row'
import type {
  AuditFilters,
  LogTypeFilter,
} from '#/features/workbench/request-logs/types/audit'

type RequestLogPanelProps = {
  disabled: boolean
  disabledMessage?: string
  draftFilters: AuditFilters
  filters: AuditFilters
  isError: boolean
  isFetching: boolean
  isLoading: boolean
  logs: ConsoleAuditLogItem[]
  onDraftFiltersChange: React.Dispatch<React.SetStateAction<AuditFilters>>
  onLogTypeChange: (logType: LogTypeFilter) => void
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  onRefresh: () => void
  onReset: () => void
  onSearch: () => void
  page: number
  pageSize: number
  total: number
  zeroResult: boolean
}

export function RequestLogPanel({
  disabled,
  disabledMessage,
  draftFilters,
  filters,
  isError,
  isFetching,
  isLoading,
  logs,
  onDraftFiltersChange,
  onLogTypeChange,
  onPageChange,
  onPageSizeChange,
  onRefresh,
  onReset,
  onSearch,
  page,
  pageSize,
  total,
  zeroResult,
}: RequestLogPanelProps) {
  const { t } = useTranslation('requestLogs')
  const longestMs = Math.max(0, ...logs.map((log) => log.duration_ms ?? 0))

  return (
    <section className="rounded-3xl border border-border bg-card p-5">
      <RequestLogFilters
        draftFilters={draftFilters}
        filters={filters}
        isFetching={isFetching}
        onDraftFiltersChange={onDraftFiltersChange}
        onLogTypeChange={onLogTypeChange}
        onRefresh={onRefresh}
        onReset={onReset}
        onSearch={onSearch}
        zeroResult={zeroResult}
      />
      {isLoading && !zeroResult ? (
        <div className="flex min-h-72 items-center justify-center text-sm text-muted-foreground">
          {t('loading')}
        </div>
      ) : isError ? (
        <EmptyLogsState
          title={t('error.title')}
          description={t('error.description')}
        />
      ) : disabled ? (
        <EmptyLogsState
          title={t('disabled.title')}
          description={disabledMessage || t('disabled.description')}
        />
      ) : logs.length === 0 ? (
        <EmptyLogsState
          title={t('empty.title')}
          description={t('empty.description')}
        />
      ) : (
        <>
          <div className="mt-2 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('table.time')}</TableHead>
                  <TableHead>{t('table.apiType')}</TableHead>
                  <TableHead>{t('table.method')}</TableHead>
                  <TableHead>{t('table.path')}</TableHead>
                  <TableHead>{t('table.status')}</TableHead>
                  <TableHead className="text-right">
                    {t('table.duration')}
                  </TableHead>
                  <TableHead>{t('table.requestId')}</TableHead>
                  <TableHead>{t('table.caller')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log, index) => (
                  <RequestLogRow
                    key={`${log.request_id ?? 'request'}-${log.created_at ?? index}`}
                    log={log}
                    longestMs={longestMs}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
          <Pager
            page={page}
            pageSize={pageSize}
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            total={total}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        </>
      )}
    </section>
  )
}
