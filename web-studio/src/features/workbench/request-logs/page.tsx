import { useQuery } from '@tanstack/react-query'
import * as React from 'react'

import { useTranslation } from 'react-i18next'

import { PageHeader, StatCard } from '#/shared/components/page'
import { useAppConnection } from '#/features/connection/hooks/use-app-connection'
import { EmptyLogsState } from '#/features/workbench/request-logs/components/empty-logs-state'
import { RequestLogPanel } from '#/features/workbench/request-logs/components/panel'
import {
  AUDIT_TOTAL_LIMIT,
  DEFAULT_FILTERS,
  DEFAULT_PAGE_SIZE,
} from '#/features/workbench/request-logs/constants/audit'
import {
  fetchAuditLogs,
  isZeroResultCombination,
} from '#/features/workbench/request-logs/lib/api'
import { formatPercent } from '#/features/workbench/request-logs/lib/format'
import type {
  AuditFilters,
  LogTypeFilter,
} from '#/features/workbench/request-logs/types/audit'

function hashSecret(value: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

export function RequestLogsRoute() {
  const { t } = useTranslation('requestLogs')
  const { connection, connectionRole, isConnectionRoleLoading } =
    useAppConnection()
  const [draftFilters, setDraftFilters] =
    React.useState<AuditFilters>(DEFAULT_FILTERS)
  const [filters, setFilters] = React.useState<AuditFilters>(DEFAULT_FILTERS)
  const [page, setPage] = React.useState(1)
  const [pageSize, setPageSize] = React.useState(DEFAULT_PAGE_SIZE)
  const zeroResult = isZeroResultCombination(filters)
  const canQueryAudit = !isConnectionRoleLoading && connectionRole !== 'unknown'
  const auditScopeKey = {
    accountId: connection.accountId,
    baseUrl: connection.baseUrl,
    keyHash: hashSecret(connection.apiKey),
    role: connectionRole,
    userId: connection.userId,
  }

  const audit = useQuery({
    enabled: canQueryAudit && !zeroResult,
    queryFn: () => fetchAuditLogs(filters, page, pageSize),
    queryKey: ['console-audit-logs', auditScopeKey, filters, page, pageSize],
    refetchInterval: 30_000,
  })

  const logs = zeroResult ? [] : (audit.data?.items ?? [])
  const disabled = audit.data?.enabled === false
  const hasMetrics =
    zeroResult || (!isConnectionRoleLoading && audit.isSuccess && !disabled)
  const total = zeroResult ? 0 : (audit.data?.total ?? 0)
  const identityParts = [connection.accountId, connection.userId].filter(
    Boolean,
  )
  const handleSearch = () => {
    setFilters({ ...draftFilters })
    setPage(1)
  }

  const handleReset = () => {
    setDraftFilters(DEFAULT_FILTERS)
    setFilters(DEFAULT_FILTERS)
    setPage(1)
  }

  const handleLogTypeChange = (logType: LogTypeFilter) => {
    const nextFilters = { ...draftFilters, logType }
    setDraftFilters(nextFilters)
    setFilters(nextFilters)
    setPage(1)
  }

  const handleRefresh = () => {
    if (zeroResult) return
    void audit.refetch()
  }

  const handlePageSizeChange = (nextPageSize: number) => {
    setPageSize(nextPageSize)
    setPage(1)
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <PageHeader
        eyebrow={
          <>
            {t('scope')}
            {identityParts.length > 0 ? (
              <span className="normal-case">
                {' '}
                · {identityParts.join(' / ')}
              </span>
            ) : null}
          </>
        }
        title={t('title')}
        actions={
          canQueryAudit || isConnectionRoleLoading ? (
            <>
              <StatCard
                className="min-w-[216px] py-3.5"
                label={t('metrics.total')}
                value={
                  hasMetrics
                    ? total >= AUDIT_TOTAL_LIMIT
                      ? `${AUDIT_TOTAL_LIMIT - 1}+`
                      : total
                    : '—'
                }
              />
              <StatCard
                className="min-w-[216px] py-3.5"
                tone="ink"
                label={t('metrics.successRate')}
                value={
                  hasMetrics
                    ? formatPercent(zeroResult ? 0 : audit.data?.success_rate)
                    : '—'
                }
              />
            </>
          ) : null
        }
      />

      {!isConnectionRoleLoading && !canQueryAudit ? (
        <EmptyLogsState
          title={t('accessRequired.title')}
          description={t('accessRequired.description')}
        />
      ) : (
        <RequestLogPanel
          disabled={disabled}
          disabledMessage={audit.data?.message}
          draftFilters={draftFilters}
          filters={filters}
          isError={audit.isError}
          isFetching={audit.isFetching}
          isLoading={
            isConnectionRoleLoading || (!zeroResult && audit.isPending)
          }
          logs={logs}
          onDraftFiltersChange={setDraftFilters}
          onLogTypeChange={handleLogTypeChange}
          onPageChange={setPage}
          onPageSizeChange={handlePageSizeChange}
          onRefresh={handleRefresh}
          onReset={handleReset}
          onSearch={handleSearch}
          page={page}
          pageSize={pageSize}
          total={total}
          zeroResult={zeroResult}
        />
      )}
    </div>
  )
}
