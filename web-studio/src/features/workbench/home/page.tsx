import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useAppConnection } from '#/features/connection/hooks/use-app-connection'
import type {
  ConnectionDraft,
  ConnectionRole,
} from '#/features/connection/lib/connection-runtime'
import { ContextCommitsPanel } from '#/features/workbench/home/components/context-commits-panel'
import {
  ContextDataPanel,
  TodayRetrievalsPanel,
} from '#/features/workbench/home/components/metric-panels'
import { TokenPanel } from '#/features/workbench/home/components/token-panel'
import type { TokenRangeId } from '#/features/workbench/home/constants/dashboard'
import {
  fetchConsoleContextCommits,
  fetchConsoleDashboardSummary,
  fetchConsoleTokenSeries,
} from '#/features/workbench/home/lib/api'
import { isDisabledPayload } from '#/features/workbench/home/lib/format'

function hashSecret(value: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

function getMetricsScopeKey(
  connection: ConnectionDraft,
  connectionRole: ConnectionRole,
) {
  const metricsKey = connection.apiKey
  return {
    accountId: connection.accountId,
    baseUrl: connection.baseUrl,
    keyHash: metricsKey ? hashSecret(metricsKey) : 'none',
    keySource: connection.apiKey ? 'api' : 'none',
    role: connectionRole,
    userId: connection.userId,
  }
}

export function HomePage() {
  const { t } = useTranslation('home')
  const [range, setRange] = useState<TokenRangeId>('fortnight')
  const { connection, connectionRole, isConnectionRoleLoading } =
    useAppConnection()
  const canQueryMetrics =
    !isConnectionRoleLoading && connectionRole !== 'unknown'
  const metricsScopeKey = getMetricsScopeKey(connection, connectionRole)

  const dashboard = useQuery({
    enabled: canQueryMetrics,
    queryFn: fetchConsoleDashboardSummary,
    queryKey: ['console-dashboard-summary', metricsScopeKey],
    refetchInterval: 30_000,
  })

  const tokenSeries = useQuery({
    enabled: canQueryMetrics,
    queryFn: () => fetchConsoleTokenSeries(range),
    queryKey: ['console-token-series', range, metricsScopeKey],
    refetchInterval: 60_000,
  })

  const contextCommits = useQuery({
    enabled: canQueryMetrics,
    queryFn: fetchConsoleContextCommits,
    queryKey: ['console-context-commits', 'last-30-days', metricsScopeKey],
    refetchInterval: 60_000,
  })

  const summary = dashboard.data
  const identityUnavailable =
    !isConnectionRoleLoading && connectionRole === 'unknown'
  const metricsUnavailable = identityUnavailable || isDisabledPayload(summary)
  const unavailableMessage = identityUnavailable
    ? t('usageAccessRequired')
    : t('usageDisabled')
  const isMetricsLoading =
    isConnectionRoleLoading || (canQueryMetrics && dashboard.isPending)
  const isSeriesLoading =
    isConnectionRoleLoading || (canQueryMetrics && tokenSeries.isPending)
  const isCommitsLoading =
    isConnectionRoleLoading || (canQueryMetrics && contextCommits.isPending)

  return (
    <div className="flex flex-col gap-4">
      <TokenPanel
        disabledMessage={unavailableMessage}
        onRangeChange={setRange}
        range={range}
        series={tokenSeries.data}
        seriesState={{
          disabled: identityUnavailable,
          isError: tokenSeries.isError,
          isLoading: isSeriesLoading,
        }}
        t={t}
        today={summary?.today_tokens}
        todayState={{
          disabled: metricsUnavailable,
          isError: dashboard.isError,
          isLoading: isMetricsLoading,
        }}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <ContextDataPanel
          data={summary?.context_counts}
          disabled={metricsUnavailable}
          disabledMessage={unavailableMessage}
          isError={dashboard.isError}
          isLoading={isMetricsLoading}
          t={t}
        />
        <TodayRetrievalsPanel
          data={summary?.today_retrievals}
          disabled={metricsUnavailable}
          disabledMessage={unavailableMessage}
          isError={dashboard.isError}
          isLoading={isMetricsLoading}
          t={t}
        />
      </div>

      <ContextCommitsPanel
        data={contextCommits.data}
        disabled={identityUnavailable}
        disabledMessage={unavailableMessage}
        isError={contextCommits.isError}
        isLoading={isCommitsLoading}
        t={t}
      />
    </div>
  )
}
