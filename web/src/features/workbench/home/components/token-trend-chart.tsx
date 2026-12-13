import { useState } from 'react'

import { TOKEN_COLORS } from '#/features/workbench/home/constants/dashboard'
import {
  axisMax,
  CHART_HEIGHT,
  CHART_WIDTH,
  pointY,
  smoothPath,
} from '#/features/workbench/home/lib/chart'
import {
  formatCompact,
  formatDay,
  formatHour,
  formatNumber,
  formatShortDate,
} from '#/features/workbench/home/lib/format'
import type {
  HomeT,
  TokenPoint,
} from '#/features/workbench/home/types/dashboard'
import { cn } from '#/shared/lib/utils'

const SERIES = [
  { key: 'vlm_input', color: TOKEN_COLORS.input, label: 'vlmInput' },
  { key: 'vlm_output', color: TOKEN_COLORS.output, label: 'vlmOutput' },
  {
    key: 'embedding_input',
    color: TOKEN_COLORS.embedding,
    label: 'embeddingInput',
  },
] as const

const MAX_LABELS = 14

function shortLabel(point: TokenPoint): string {
  return point.hour === undefined
    ? formatShortDate(point.date)
    : formatHour(point.hour)
}

function peakLabel(point: TokenPoint): string {
  return point.hour === undefined
    ? formatDay(point.date, { day: 'numeric', month: 'short' })
    : formatHour(point.hour)
}

function longLabel(point: TokenPoint): string {
  const day = formatDay(point.date, {
    day: '2-digit',
    month: 'short',
    weekday: 'short',
  })
  return point.hour === undefined ? day : `${day} · ${formatHour(point.hour)}`
}

export function TokenTrendChart({
  items,
  t,
}: {
  items: TokenPoint[]
  t: HomeT
}) {
  const [hover, setHover] = useState<number | null>(null)
  const count = items.length
  const largestOf = (point: TokenPoint) =>
    Math.max(...SERIES.map(({ key }) => point[key]))
  const max = axisMax(Math.max(0, ...items.map(largestOf)))
  const paths = Object.fromEntries(
    SERIES.map(({ key }) => [
      key,
      smoothPath(
        items.map((point) => point[key]),
        max,
      ),
    ]),
  )
  const left = (index: number) => `${((index + 0.5) / count) * 100}%`
  const labelEvery = Math.ceil(count / MAX_LABELS)
  const peak = items.reduce(
    (best, point, index) => (point.total > items[best].total ? index : best),
    0,
  )
  const peakOnRight = peak >= count / 2
  const active = hover === null ? undefined : items[hover]

  return (
    <div className="mt-4 overflow-x-auto pt-2">
      <div className="flex min-w-[640px] gap-3.5">
        <div
          className="flex w-[34px] shrink-0 -translate-y-[7px] flex-col justify-between text-right font-mono text-[11px] text-muted-foreground"
          style={{ height: CHART_HEIGHT + 14 }}
        >
          {[3, 2, 1, 0].map((step) => (
            <span key={step}>{formatCompact((max / 3) * step)}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            className="relative"
            style={{ height: CHART_HEIGHT }}
            onMouseLeave={() => setHover(null)}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 flex flex-col justify-between"
            >
              <div className="border-t border-dashed border-border" />
              <div className="border-t border-dashed border-border" />
              <div className="border-t border-dashed border-border" />
              <div className="border-t border-foreground" />
            </div>
            <svg
              viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
              preserveAspectRatio="none"
              role="img"
              aria-label={t('tokenTrend.chartLabel', {
                end: longLabel(items[count - 1]),
                start: longLabel(items[0]),
              })}
              className="absolute inset-0 size-full overflow-visible"
            >
              <path
                d={paths.embedding_input.area}
                fill={TOKEN_COLORS.embedding}
                fillOpacity={0.1}
              />
              <path
                d={paths.vlm_input.area}
                fill={TOKEN_COLORS.input}
                fillOpacity={0.08}
              />
              {[...SERIES].reverse().map(({ color, key }) => (
                <path
                  key={key}
                  d={paths[key].line}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>

            {hover === null && items[peak].total > 0 ? (
              <div
                className="pointer-events-none absolute rounded-sm bg-brand px-[7px] py-[3px] font-mono text-[11px] whitespace-nowrap text-brand-foreground"
                style={{
                  left: left(peak),
                  top: Math.max(0, pointY(largestOf(items[peak]), max) - 10),
                  transform: peakOnRight
                    ? 'translateX(calc(-100% - 14px))'
                    : 'translateX(14px)',
                }}
              >
                {t('tokenTrend.peak', {
                  total: formatCompact(items[peak].total),
                  when: peakLabel(items[peak]),
                })}
              </div>
            ) : null}

            {hover !== null && active ? (
              <div className="pointer-events-none">
                <div
                  className="absolute inset-y-0 border-l border-foreground"
                  style={{ left: left(hover) }}
                />
                {SERIES.map(({ color, key }) => (
                  <div
                    key={key}
                    className="absolute -mt-[5px] -ml-[5px] size-2.5 rounded-full ring-2 ring-card"
                    style={{
                      backgroundColor: color,
                      left: left(hover),
                      top: pointY(active[key], max),
                    }}
                  />
                ))}
                <div
                  className="absolute top-3 z-10 w-[230px] rounded-xl bg-ink p-3.5 text-xs text-ink-foreground"
                  style={
                    hover >= count / 2
                      ? { right: `calc(100% - ${left(hover)} + 14px)` }
                      : { left: `calc(${left(hover)} + 14px)` }
                  }
                >
                  <div className="mb-2 font-mono text-[11px] text-faint uppercase">
                    {longLabel(active)}
                  </div>
                  {SERIES.map(({ color, key, label }) => (
                    <div
                      key={key}
                      className="mt-[5px] flex justify-between gap-5"
                    >
                      <span className="flex items-center gap-2 text-ink-muted">
                        <span
                          className="h-[3px] w-2.5 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        {t(`todayTokens.${label}`)}
                      </span>
                      <span className="font-mono">
                        {formatNumber(active[key])}
                      </span>
                    </div>
                  ))}
                  <div className="mt-2 flex justify-between gap-5 border-t border-ink-border pt-2 text-brand">
                    <span>{t('tokenTrend.total')}</span>
                    <span className="font-mono">
                      {formatNumber(active.total)}
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            <div
              className="absolute inset-0 grid"
              style={{
                gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
              }}
            >
              {items.map((point, index) => (
                <div
                  key={`${point.date}-${point.hour ?? ''}`}
                  onMouseEnter={() => setHover(index)}
                />
              ))}
            </div>
          </div>
          <div className="relative mt-2.5 h-6 font-mono text-[11px] text-muted-foreground">
            {items.map((point, index) =>
              (count - 1 - index) % labelEvery === 0 ? (
                <span
                  key={`${point.date}-${point.hour ?? ''}`}
                  className={cn(
                    'absolute -translate-x-1/2 whitespace-nowrap',
                    hover === index && 'font-medium text-foreground',
                  )}
                  style={{ left: left(index) }}
                >
                  {shortLabel(point)}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
