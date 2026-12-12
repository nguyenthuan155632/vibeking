import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { CountUp, Panel } from '#/features/workbench/home/components/panel'
import {
  asNumber,
  formatNumber,
  formatShare,
} from '#/features/workbench/home/lib/format'
import type {
  ContextCounts,
  HomeT,
  RetrievalCounts,
} from '#/features/workbench/home/types/dashboard'
import { cn } from '#/shared/lib/utils'
import { Skeleton } from '#/shared/ui/skeleton'

const CONTEXT_KINDS = ['files', 'memories', 'skills'] as const

type MetricProps<T> = {
  data: T | undefined
  disabled: boolean
  disabledMessage: string
  isError: boolean
  isLoading: boolean
  t: HomeT
}

function MetricPanel({
  children,
  disabled,
  disabledMessage,
  isError,
  isLoading,
  link,
  t,
  title,
  tone,
  total,
}: Omit<MetricProps<never>, 'data'> & {
  children: ReactNode
  link: { label: string; to: '/filesystem' | '/request-logs' }
  title: string
  tone: 'ink' | 'paper'
  total: number
}) {
  const ink = tone === 'ink'
  return (
    <Panel tone={tone} className="flex flex-col gap-[18px]">
      <div className="flex items-center justify-between gap-3">
        <h2 className={cn('eyebrow', ink && 'text-ink-muted')}>{title}</h2>
        <Link
          to={link.to}
          className={cn(
            'shrink-0 text-[13px] underline outline-none focus-visible:ring-2 focus-visible:ring-ring',
            ink ? 'text-brand' : 'text-foreground',
          )}
        >
          {link.label} →
        </Link>
      </div>
      <div className="figure-num text-[56px] wrap-anywhere">
        {isLoading ? (
          <Skeleton className={cn('h-14 w-44', ink && 'bg-ink-raised')} />
        ) : isError ? (
          <p
            className={cn(
              'py-4 font-sans text-sm font-normal tracking-normal',
              ink ? 'text-ink-muted' : 'text-destructive',
            )}
          >
            {t('requestFailed')}
          </p>
        ) : disabled ? (
          '—'
        ) : (
          <CountUp value={total} />
        )}
      </div>
      {isLoading || isError ? null : disabled ? (
        <p className={cn('text-[13px]', ink ? 'text-ink-muted' : 'text-body')}>
          {disabledMessage}
        </p>
      ) : (
        children
      )}
    </Panel>
  )
}

export function ContextDataPanel({
  data,
  t,
  ...state
}: MetricProps<ContextCounts>) {
  return (
    <MetricPanel
      {...state}
      t={t}
      tone="ink"
      title={t('contextData.title')}
      total={asNumber(data?.total)}
      link={{ label: t('contextData.open'), to: '/filesystem' }}
    >
      <dl className="grid grid-cols-3 gap-3">
        {CONTEXT_KINDS.map((key) => (
          <div key={key} className="border-t border-ink-border pt-2.5">
            <dt className="text-xs text-ink-muted">
              {t(`contextData.${key}`)}
            </dt>
            <dd className="mt-1 font-mono text-base">
              {formatNumber(data?.[key])}
            </dd>
          </div>
        ))}
      </dl>
    </MetricPanel>
  )
}

export function TodayRetrievalsPanel({
  data,
  t,
  ...state
}: MetricProps<RetrievalCounts>) {
  const find = asNumber(data?.find)
  const search = asNumber(data?.search)
  const total = asNumber(data?.total)
  return (
    <MetricPanel
      {...state}
      t={t}
      tone="paper"
      title={t('todayRetrievals.title')}
      total={total}
      link={{ label: t('todayRetrievals.open'), to: '/request-logs' }}
    >
      <div>
        <div aria-hidden="true" className="flex h-3.5 gap-[3px]">
          {total === 0 ? (
            <span className="flex-1 rounded-sm bg-hairline" />
          ) : null}
          {find > 0 ? (
            <span
              className="min-w-1.5 rounded-sm bg-foreground"
              style={{ flex: `${find} 1 0` }}
            />
          ) : null}
          {search > 0 ? (
            <span
              className="min-w-1.5 rounded-sm border border-brand-foreground bg-brand"
              style={{ flex: `${search} 1 0` }}
            />
          ) : null}
        </div>
        <div className="mt-2.5 flex justify-between gap-4 text-[13px] text-body">
          {[
            { label: t('todayRetrievals.find'), value: find },
            { label: t('todayRetrievals.search'), value: search },
          ].map(({ label, value }) => (
            <span key={label}>
              <span className="font-mono text-foreground">{label}</span>{' '}
              {formatNumber(value)} · {formatShare(value, total)}
            </span>
          ))}
        </div>
      </div>
    </MetricPanel>
  )
}
