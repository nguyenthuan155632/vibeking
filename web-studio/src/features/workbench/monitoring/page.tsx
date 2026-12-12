import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ActivityIcon,
  ArrowRightIcon,
  CheckIcon,
  CircleAlertIcon,
  CpuIcon,
  DatabaseIcon,
  FolderIcon,
  LayoutDashboardIcon,
  ListTodoIcon,
  LockKeyholeIcon,
  RefreshCwIcon,
  SearchIcon,
} from 'lucide-react'
import * as React from 'react'
import { useTranslation } from 'react-i18next'

import { Alert, AlertDescription, AlertTitle } from '#/shared/ui/alert'
import { Button } from '#/shared/ui/button'

import { useAppConnection } from '#/features/connection/hooks/use-app-connection'
import { ObserverStatusContent } from '#/features/workbench/monitoring/components/observer-status-content'
import { getObserverSystem, getOvResult } from '#/shared/api/ov-client/index'
import { cn } from '#/shared/lib/utils'
import { PageHeader } from '#/shared/components/page'
import { Card } from '#/shared/ui/card'

type ObserverComponent = {
  has_errors: boolean
  is_healthy: boolean
  name: string
  status: string
}

type MonitoringOverview = {
  components: Record<string, ObserverComponent>
  errors: string[]
  healthy: boolean
}

const MONITOR_TYPES = [
  ['overview', LayoutDashboardIcon],
  ['queue', ListTodoIcon],
  ['vectordb', DatabaseIcon],
  ['models', CpuIcon],
  ['filesystem', FolderIcon],
  ['lock', LockKeyholeIcon],
  ['retrieval', SearchIcon],
] as const

type MonitorType = (typeof MONITOR_TYPES)[number][0]

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function normalizeComponent(
  name: string,
  value: unknown,
): ObserverComponent | undefined {
  if (!isRecord(value)) return undefined

  return {
    has_errors: value.has_errors === true,
    is_healthy: value.is_healthy === true,
    name: typeof value.name === 'string' ? value.name : name,
    status: typeof value.status === 'string' ? value.status : '',
  }
}

async function fetchMonitoringOverview(): Promise<MonitoringOverview> {
  const observer =
    await getOvResult<Record<string, unknown>>(getObserverSystem())
  const rawComponents = isRecord(observer.components) ? observer.components : {}
  const components: Record<string, ObserverComponent> = {}

  for (const [name] of MONITOR_TYPES) {
    if (name === 'overview') continue
    const component = normalizeComponent(name, rawComponents[name])
    if (component) components[name] = component
  }

  return {
    components,
    errors: Array.isArray(observer.errors)
      ? observer.errors.filter(
          (error): error is string => typeof error === 'string',
        )
      : [],
    healthy: observer.is_healthy === true,
  }
}

function HealthLabel({ healthy }: { healthy: boolean | undefined }) {
  const { t } = useTranslation('monitoringPage')
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 font-mono text-[11.5px]',
        healthy === undefined
          ? 'text-muted-foreground'
          : healthy
            ? 'text-success'
            : 'text-destructive',
      )}
    >
      <span
        className={cn(
          'size-2 rounded-full ring-[3px]',
          healthy === undefined
            ? 'bg-faint ring-muted'
            : healthy
              ? 'bg-success-dot ring-success/15'
              : 'bg-destructive ring-destructive/15',
        )}
      />
      {healthy === undefined
        ? t('health.unknown')
        : healthy
          ? t('health.healthy')
          : t('health.unhealthy')}
    </span>
  )
}

function isComponentHealthy(
  component: ObserverComponent | undefined,
): boolean | undefined {
  return component && component.is_healthy && !component.has_errors
}

export function MonitoringRoute() {
  const { i18n, t } = useTranslation('monitoringPage')
  const { identityScopeKey, serverMode } = useAppConnection()
  const [activeType, setActiveType] = React.useState<MonitorType>('overview')
  const monitoringQuery = useQuery({
    enabled: serverMode !== 'offline',
    queryFn: fetchMonitoringOverview,
    queryKey: ['monitoring-overview', identityScopeKey],
    refetchInterval: 10_000,
    retry: false,
    staleTime: 5_000,
  })
  const overview = monitoringQuery.data
  const selectedComponent =
    activeType === 'overview' ? undefined : overview?.components[activeType]
  const SelectedMonitorIcon =
    MONITOR_TYPES.find(([name]) => name === activeType)?.[1] ?? ActivityIcon
  const components = MONITOR_TYPES.slice(1).map(([name, Icon]) => ({
    healthy: isComponentHealthy(overview?.components[name]),
    Icon,
    name,
  }))
  const reporting = components.filter(({ healthy }) => healthy !== undefined)
  const healthyCount = reporting.filter(({ healthy }) => healthy).length
  const updatedAt = monitoringQuery.dataUpdatedAt
    ? new Intl.DateTimeFormat(i18n.resolvedLanguage, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(monitoringQuery.dataUpdatedAt)
    : undefined

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <PageHeader
        eyebrow={t('description')}
        title={t('title')}
        actions={
          <>
            {updatedAt ? (
              <span className="font-mono text-xs text-muted-foreground">
                {t('updatedAt', { time: updatedAt })}
              </span>
            ) : null}
            <Button
              type="button"
              variant="outline"
              disabled={monitoringQuery.isFetching}
              onClick={() => void monitoringQuery.refetch()}
            >
              <RefreshCwIcon
                className={cn(
                  'size-3.5',
                  monitoringQuery.isFetching && 'animate-spin',
                )}
              />
              {t('refresh')}
            </Button>
          </>
        }
      />

      {serverMode === 'offline' ? (
        <Alert>
          <CircleAlertIcon />
          <AlertTitle>{t('offline.title')}</AlertTitle>
          <AlertDescription>
            {t('offline.description')}{' '}
            <Link to="/settings" className="font-medium text-primary underline">
              {t('offline.action')}
            </Link>
          </AlertDescription>
        </Alert>
      ) : monitoringQuery.isLoading ? (
        <Card className="min-h-64 items-center justify-center">
          <RefreshCwIcon className="size-5 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{t('loading')}</p>
        </Card>
      ) : monitoringQuery.isError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>{t('loadFailed')}</AlertTitle>
          <AlertDescription>
            {monitoringQuery.error instanceof Error
              ? monitoringQuery.error.message
              : String(monitoringQuery.error)}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <section className="flex flex-wrap items-center gap-x-7 gap-y-5 rounded-3xl bg-ink px-8 py-7 text-ink-foreground">
            <span
              className={cn(
                'flex size-16 shrink-0 items-center justify-center rounded-full',
                overview?.healthy
                  ? 'bg-brand text-brand-foreground'
                  : 'bg-destructive text-white',
              )}
            >
              {overview?.healthy ? (
                <CheckIcon className="size-7" strokeWidth={2.5} />
              ) : (
                <CircleAlertIcon className="size-7" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="figure-num text-[32px] leading-[1.1] tracking-[-0.03em]">
                {overview?.healthy
                  ? t('summary.healthy')
                  : t('summary.unhealthy')}
              </p>
              <p className="mt-2 font-mono text-xs text-ink-muted">
                {t('summary.components', {
                  healthy: healthyCount,
                  total: reporting.length,
                })}
              </p>
            </div>
            <div aria-hidden="true" className="flex gap-1.5">
              {reporting.map(({ healthy, name }) => (
                <span
                  key={name}
                  className={cn(
                    'h-10 w-3.5 rounded-sm',
                    healthy ? 'bg-brand' : 'bg-destructive',
                  )}
                />
              ))}
            </div>
          </section>

          <div
            role="tablist"
            aria-label={t('tabs.label')}
            className="flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full border border-border bg-card p-[3px]"
          >
            {MONITOR_TYPES.map(([name]) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={activeType === name}
                className={cn(
                  'h-9 shrink-0 rounded-full px-3.5 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  activeType === name
                    ? 'bg-primary font-medium text-primary-foreground'
                    : 'text-body hover:text-foreground',
                )}
                onClick={() => setActiveType(name)}
              >
                {t(`tabs.${name}`)}
              </button>
            ))}
          </div>

          {activeType === 'overview' ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {components.map(({ healthy, Icon, name }) => (
                <button
                  key={name}
                  type="button"
                  className="flex flex-col rounded-[18px] border border-border bg-card p-6 text-left outline-none hover:border-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setActiveType(name)}
                >
                  <span className="flex w-full items-center justify-between gap-3">
                    <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
                      <Icon className="size-[18px]" strokeWidth={1.8} />
                    </span>
                    <HealthLabel healthy={healthy} />
                  </span>
                  <span className="mt-3.5 font-heading text-[22px] leading-tight font-semibold tracking-[-0.02em]">
                    {t(`tabs.${name}`)}
                  </span>
                  <span className="mt-1.5 mb-3.5 text-[13.5px] leading-normal text-body">
                    {t(`detail.descriptions.${name}`)}
                  </span>
                  <span className="mt-auto inline-flex items-center gap-1.5 font-mono text-xs text-body">
                    {t('detail.open')}
                    <ArrowRightIcon className="size-3" />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <section className="rounded-3xl border border-border bg-card px-7 py-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-muted">
                    <SelectedMonitorIcon
                      className="size-[18px]"
                      strokeWidth={1.8}
                    />
                  </span>
                  <div>
                    <h2 className="font-heading text-[22px] leading-tight font-semibold tracking-[-0.02em]">
                      {t(`tabs.${activeType}`)}
                    </h2>
                    <p className="mt-1 text-[13.5px] text-body">
                      {t(`detail.descriptions.${activeType}`)}
                    </p>
                  </div>
                </div>
                <HealthLabel healthy={isComponentHealthy(selectedComponent)} />
              </div>
              <div className="mt-5">
                <ObserverStatusContent
                  status={selectedComponent?.status ?? ''}
                />
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
