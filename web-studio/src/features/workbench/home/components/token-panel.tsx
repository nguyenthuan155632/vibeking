import {
  CountUp,
  EmptyState,
  Panel,
} from '#/features/workbench/home/components/panel'
import { TokenTrendChart } from '#/features/workbench/home/components/token-trend-chart'
import {
  TOKEN_COLORS,
  TOKEN_RANGES,
} from '#/features/workbench/home/constants/dashboard'
import type { TokenRangeId } from '#/features/workbench/home/constants/dashboard'
import {
  asNumber,
  formatNumber,
  formatShare,
  getLastDaysRange,
  isDisabledPayload,
} from '#/features/workbench/home/lib/format'
import {
  lastDayOfHours,
  normalizeTokenSeries,
} from '#/features/workbench/home/lib/normalize'
import type {
  ConsoleSeries,
  HomeT,
  TokenCounts,
  TokenSeriesItem,
} from '#/features/workbench/home/types/dashboard'
import i18n from '#/i18n/core'
import { cn } from '#/shared/lib/utils'
import { Skeleton } from '#/shared/ui/skeleton'

type LoadState = {
  disabled: boolean
  isError: boolean
  isLoading: boolean
}

/** "SUN DEC 13 · 06:58 GMT+9" in the viewer's own time zone. */
function nowLabel(): string {
  const now = new Date()
  const locale = i18n.resolvedLanguage ?? i18n.language
  const day = now
    .toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      weekday: 'short',
    })
    .replaceAll(',', '')
  const time = now.toLocaleTimeString(locale, {
    hour: '2-digit',
    hour12: false,
    minute: '2-digit',
    timeZoneName: 'short',
  })
  return `${day} · ${time}`
}

export function TokenPanel({
  disabledMessage,
  onRangeChange,
  range,
  series,
  seriesState,
  t,
  today,
  todayState,
}: {
  disabledMessage: string
  onRangeChange: (range: TokenRangeId) => void
  range: TokenRangeId
  series: ConsoleSeries<TokenSeriesItem> | undefined
  seriesState: LoadState
  t: HomeT
  today: TokenCounts | undefined
  todayState: LoadState
}) {
  const points = normalizeTokenSeries(series?.items)
  const items =
    range === 'day'
      ? lastDayOfHours(
          points,
          getLastDaysRange(1).endDate,
          new Date().getHours(),
        )
      : points
  const ready =
    !todayState.isLoading && !todayState.isError && !todayState.disabled
  const tiles = [
    {
      color: TOKEN_COLORS.input,
      label: t('todayTokens.vlmInput'),
      value: today?.vlm_input,
    },
    {
      color: TOKEN_COLORS.output,
      label: t('todayTokens.vlmOutput'),
      value: today?.vlm_output,
    },
    {
      color: TOKEN_COLORS.embedding,
      label: t('todayTokens.embeddingInput'),
      value: today?.embedding_input,
    },
  ]

  return (
    <Panel className="sm:px-8 sm:pt-7">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0">
          <div className="eyebrow flex items-center gap-2">
            <span className="size-2 shrink-0 rounded-full bg-foreground" />
            <h2 className="font-normal">{t('todayTokens.title')}</h2>
            <span aria-hidden="true">·</span>
            <span>{nowLabel()}</span>
          </div>
          <div className="figure-num mt-3.5 text-[clamp(3rem,7vw,88px)] tracking-[-0.05em] wrap-anywhere tabular-nums">
            {todayState.isLoading ? (
              <Skeleton className="h-[88px] w-80 max-w-full" />
            ) : todayState.isError ? (
              <p className="py-4 font-sans text-sm font-normal tracking-normal text-destructive">
                {t('requestFailed')}
              </p>
            ) : todayState.disabled ? (
              '—'
            ) : (
              <CountUp value={asNumber(today?.total)} />
            )}
          </div>
        </div>
        <div
          role="group"
          aria-label={t('tokenTrend.rangeLabel')}
          className="flex gap-0.5 rounded-full border border-border p-[3px] font-mono text-xs"
        >
          {TOKEN_RANGES.map(({ id }) => (
            <button
              key={id}
              type="button"
              aria-pressed={range === id}
              className={cn(
                'h-8 rounded-full px-3.5 outline-none focus-visible:ring-2 focus-visible:ring-ring',
                range === id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              onClick={() => onRangeChange(id)}
            >
              {t(`tokenTrend.ranges.${id}`)}
            </button>
          ))}
        </div>
      </div>

      {todayState.disabled ? (
        <p className="mt-3 text-[13px] text-body">{disabledMessage}</p>
      ) : null}

      {ready ? (
        <dl className="mt-6 grid border-y border-hairline sm:grid-cols-3">
          {tiles.map(({ color, label, value }) => (
            <div
              key={label}
              className="border-hairline py-3.5 not-last:border-b sm:px-5 sm:not-last:border-r sm:not-last:border-b-0 sm:first:pl-0"
            >
              <dt className="flex items-center gap-2 text-[13px] text-body">
                <span
                  className="h-[3px] w-3.5 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {label}
              </dt>
              <dd className="mt-1.5 flex items-baseline gap-2.5">
                <span className="font-heading text-[26px] leading-tight font-semibold tracking-[-0.03em] tabular-nums">
                  {formatNumber(value)}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {formatShare(value, today?.total)}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {seriesState.isLoading ? (
        <Skeleton className="mt-6 h-[314px] w-full" />
      ) : (
        <TrendBody
          disabledMessage={disabledMessage}
          isDisabled={seriesState.disabled || isDisabledPayload(series)}
          isError={seriesState.isError}
          items={items}
          t={t}
        />
      )}
    </Panel>
  )
}

function TrendBody({
  disabledMessage,
  isDisabled,
  isError,
  items,
  t,
}: {
  disabledMessage: string
  isDisabled: boolean
  isError: boolean
  items: ReturnType<typeof normalizeTokenSeries>
  t: HomeT
}) {
  if (!isError && !isDisabled && items.length > 0)
    return <TokenTrendChart items={items} t={t} />
  return (
    <div className="mt-6">
      <EmptyState>
        {isError
          ? t('requestFailed')
          : isDisabled
            ? disabledMessage
            : t('tokenTrend.empty')}
      </EmptyState>
    </div>
  )
}
